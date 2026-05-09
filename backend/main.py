from fastapi import FastAPI, UploadFile, File, HTTPException, BackgroundTasks, Depends
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy.orm import Session
from typing import Dict, Any, List
from pydantic import BaseModel
import uuid
import os

from core import (
    process_pdf_logic,
    retrieve,
    llm,
    get_collection,
    get_job_status,
    evaluate_quiz,
    get_doc_text,
    build_index,
    make_chunks,
    extract_pages
)

from database import engine, Base, get_db
from models import User, Document
from auth import (
    get_password_hash,
    verify_password,
    create_access_token,
    get_current_user,
    ACCESS_TOKEN_EXPIRE_MINUTES
)
from datetime import timedelta
import json


Base.metadata.create_all(bind=engine)

app = FastAPI(title="PDF Intelligence API")


app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

os.makedirs("uploads", exist_ok=True)

class UserCreate(BaseModel):
    username: str
    password: str

class ChatRequest(BaseModel):
    document_id: str
    question: str

class QuizSubmitRequest(BaseModel):
    document_id: str
    user_answers: List[str]

@app.get("/")
def read_root():
    return {"status": "Jarvis Backend Core Online"}

@app.post("/api/auth/signup")
def signup(user: UserCreate, db: Session = Depends(get_db)):
    existing_user = db.query(User).filter(User.username == user.username).first()
    if existing_user:
        raise HTTPException(status_code=400, detail="Username already registered")
    
    # First user becomes admin automatically
    is_first_user = db.query(User).count() == 0
    role = "admin" if is_first_user or user.username == "admin" else "user"
    
    hashed_password = get_password_hash(user.password)
    new_user = User(username=user.username, password_hash=hashed_password, role=role)
    db.add(new_user)
    db.commit()
    db.refresh(new_user)
    return {"message": "User created successfully", "role": role}

@app.post("/api/auth/login")
def login(form_data: OAuth2PasswordRequestForm = Depends(), db: Session = Depends(get_db)):
    user = db.query(User).filter(User.username == form_data.username).first()
    if not user or not verify_password(form_data.password, user.password_hash):
        raise HTTPException(status_code=400, detail="Incorrect username or password")
    
    access_token_expires = timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    access_token = create_access_token(
        data={"sub": user.username, "role": user.role}, expires_delta=access_token_expires
    )
    return {"access_token": access_token, "token_type": "bearer", "role": user.role}

@app.get("/api/auth/me")
def get_me(current_user: User = Depends(get_current_user)):
    return {"username": current_user.username, "role": current_user.role}

@app.post("/api/upload")
async def upload_pdf(
    background_tasks: BackgroundTasks, 
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    if not file.filename.endswith(".pdf"):
        raise HTTPException(status_code=400, detail="Only PDF files are supported.")
        
    doc_id = str(uuid.uuid4())
    file_path = f"uploads/{doc_id}.pdf"
    
    with open(file_path, "wb") as buffer:
        content = await file.read()
        buffer.write(content)
        
    
    is_global = current_user.role == "admin"
    new_doc = Document(
        doc_id=doc_id, 
        filename=file.filename, 
        file_path=file_path,
        is_global=is_global,
        uploader_id=current_user.id
    )
    db.add(new_doc)
    db.commit()
    
    
    background_tasks.add_task(process_pdf_logic, doc_id, file_path)
    
    return {"document_id": doc_id, "message": "Document uploaded and processing started."}

@app.get("/api/documents")
def list_documents(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    
    docs = db.query(Document).filter(
        (Document.is_global == True) | (Document.uploader_id == current_user.id)
    ).all()
    
    result = []
    for d in docs:
        result.append({
            "doc_id": d.doc_id,
            "filename": d.filename,
            "status": d.status,
            "is_global": d.is_global,
            "uploaded_by_me": d.uploader_id == current_user.id
        })
    return result

@app.get("/api/status/{document_id}")
def get_status(document_id: str, db: Session = Depends(get_db)):
    
    status = get_job_status(document_id)
    if status:
        return status
        
    # Check DB
    doc = db.query(Document).filter(Document.doc_id == document_id).first()
    if not doc:
        raise HTTPException(status_code=404, detail="Document ID not found.")
        
    questions = doc.questions
    if type(questions) is str:
        try:
            questions = json.loads(questions)
        except:
            questions = []

    return {
        "status": doc.status,
        "summary": doc.summary,
        "questions": questions,
        "error": doc.error
    }

@app.post("/api/evaluate")
def evaluate_user_quiz(request: QuizSubmitRequest, db: Session = Depends(get_db)):
    status = get_status(request.document_id, db)
    if status.get('status') != 'completed':
        raise HTTPException(status_code=400, detail="Document not fully processed yet or not found.")
        
    questions = status.get('questions', [])
    if type(questions) is str:
        try:
            questions = json.loads(questions)
        except:
            questions = []

    if not questions:
        raise HTTPException(status_code=400, detail="No quiz questions were generated for this document.")
        
    if len(request.user_answers) != len(questions):
        raise HTTPException(status_code=400, detail="Number of answers provided does not match the number of questions.")
        
    _, full_text = get_doc_text(request.document_id)
    
    
    try:
        feedback = evaluate_quiz(questions, request.user_answers, full_text)
        return feedback
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/chat")
def chat_with_document(request: ChatRequest, db: Session = Depends(get_db)):
    status = get_status(request.document_id, db)
    if status.get('status') != 'completed':
        raise HTTPException(status_code=400, detail="Document not fully processed yet or not found.")

    # ChromaDB is in-memory; rebuild index if lost after a server restart
    collection = get_collection(request.document_id)
    if collection is None:
        pdf_path = f"uploads/{request.document_id}.pdf"
        if not os.path.exists(pdf_path):
            raise HTTPException(status_code=500, detail="PDF file not found on disk. Please re-upload.")
        try:
            pages = extract_pages(pdf_path)
            full_text = "\n\n".join(pages)
            chunks = make_chunks(full_text)
            build_index(chunks, request.document_id)
        except Exception as e:
            raise HTTPException(status_code=500, detail=f"Failed to rebuild vector index: {e}")

    try:
        chunks = retrieve(request.question, request.document_id)

        page1_text, _ = get_doc_text(request.document_id)
        context = '\n\n'.join([page1_text] + chunks)

        response = llm(
            system_prompt=(
                "You are a strict, technical AI assistant named Jarvis. "
                "YOUR PRIME DIRECTIVE: You MUST ONLY answer technical questions related to the document's subject matter. "
                "You MUST STRICTLY REFUSE to answer questions asking for: \n"
                "- The number of pages in the document\n"
                "- The table of contents\n"
                "- Which topic starts on which page or where a topic is located\n"
                "- Document structure, formatting, or metadata\n\n"
                "If the user asks any of the above, or any non-technical question, reply EXACTLY with: 'I can only answer technical questions related to the core subject matter. I do not provide information about document structure, page counts, or table of contents.'\n"
                "Answer using ONLY the provided context. Be highly analytical and direct."
            ),
            user_prompt=f'Context:\n{context}\n\nUser Query: {request.question}',
            max_tokens=800,
            temperature=0.3
        )
        return {"answer": response}

    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
