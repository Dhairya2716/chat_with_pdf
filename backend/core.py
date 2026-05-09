import fitz, re, json, threading
import torch
import chromadb
from sentence_transformers import SentenceTransformer
from groq import Groq
import os
from dotenv import load_dotenv
from database import SessionLocal
from models import Document

load_dotenv()

device = 'cuda' if torch.cuda.is_available() else 'cpu'


GROQ_API_KEY = os.environ.get('GROQ_API_KEY', 'default_fallback_if_not_set')
if GROQ_API_KEY == 'default_fallback_if_not_set':
    GROQ_API_KEY = os.getenv('GROQ_API_KEY')
    
groq_client = Groq(api_key=GROQ_API_KEY)
GROQ_MODEL  = 'llama-3.3-70b-versatile'


embedder = SentenceTransformer('all-MiniLM-L6-v2', device=device)
chroma_client = chromadb.Client()
collection = None


JOBS = {} 

UNICODE_FIXES = {
    '\ufb00':'ff','\ufb01':'fi','\ufb02':'fl',
    '\ufb03':'ffi','\ufb04':'ffl',
    '\u2019':"'",'\u2018':"'",'\u201c':'"','\u201d':'"',
    '\u2013':'-','\u2014':'-','\u2026':'...','\xa0':' ','\x0c':' ',
}

def clean_text(text):
    for bad, good in UNICODE_FIXES.items():
        text = text.replace(bad, good)
    text = re.sub(r'([A-Za-z])&([A-Za-z])', lambda m: m.group(1)+'ti'+m.group(2), text)
    text = re.sub(r'([a-z])A([a-z])',        lambda m: m.group(1)+'ti'+m.group(2), text)
    text = re.sub(r'([a-z])C([a-z])',        lambda m: m.group(1)+'ti'+m.group(2), text)
    text = re.sub(r'fib([aeiou]?ng)',         lambda m: 'fitti'+m.group(1), text)
    text = re.sub(r'\bhfps\b','https',text)
    text = re.sub(r'\n{3,}','\n\n',text)
    text = re.sub(r'[ \t]{2,}',' ',text)
    lines = [l.strip() for l in text.split('\n') if len(l.strip()) > 2]
    return '\n'.join(lines)

def extract_pages(pdf_path):
    doc = fitz.open(pdf_path)
    pages = []
    for i, page in enumerate(doc):
        cleaned = clean_text(page.get_text('text'))
        if cleaned.strip():
            pages.append(f'[Page {i+1}]\n{cleaned}')
    doc.close()
    return pages

def get_doc_text(doc_id: str):
    file_path = f"uploads/{doc_id}.pdf"
    if not os.path.exists(file_path):
        return "", ""
    pages = extract_pages(file_path)
    page1_text = pages[0] if pages else ""
    full_text = "\n\n".join(pages)
    return page1_text, full_text

def make_chunks(text, size=300, overlap=80):
    chunks, start = [], 0
    while start < len(text):
        end = start + size
        if end < len(text):
            for sep in ['\n', '. ', ' ']:
                pos = text.rfind(sep, start + size // 2, end)
                if pos > start:
                    end = pos + len(sep); break
        chunk = text[start:end].strip()
        if len(chunk) > 20:
            chunks.append(chunk)
        start = end - overlap
    return chunks

def build_index(chunks, doc_id):
    global chroma_client
    try:
        chroma_client.delete_collection(f'pdf_{doc_id}')
    except Exception:
        pass
    collection = chroma_client.create_collection(
        name=f'pdf_{doc_id}', metadata={'hnsw:space': 'cosine'}
    )
    embs = embedder.encode(chunks, device=device, batch_size=64,
                           show_progress_bar=False).tolist()
    collection.add(documents=chunks, embeddings=embs,
                   ids=[f'c{i}' for i in range(len(chunks))])

def get_collection(doc_id):
    global chroma_client
    try:
        return chroma_client.get_collection(f'pdf_{doc_id}')
    except Exception:
        return None

def retrieve(question, doc_id, top_k=7):
    collection = get_collection(doc_id)
    if not collection: return []
    q_emb = embedder.encode([question], device=device).tolist()
    res   = collection.query(query_embeddings=q_emb, n_results=top_k)
    docs  = res['documents'][0]
    ids   = [int(x[1:]) for x in res['ids'][0]]
    return [doc for _, doc in sorted(zip(ids, docs))]

def llm(system_prompt, user_prompt, max_tokens=1500, temperature=0.4):
    r = groq_client.chat.completions.create(
        model=GROQ_MODEL,
        messages=[
            {'role': 'system', 'content': system_prompt},
            {'role': 'user',   'content': user_prompt}
        ],
        max_tokens=max_tokens,
        temperature=temperature
    )
    return r.choices[0].message.content.strip()

def generate_summary(text):
    CHUNK_SIZE = 12000

    # Short doc
    if len(text) <= CHUNK_SIZE:
        return _summarize_chunk(text)

    # Long doc — map-reduce: summarise chunks then merge
    chunks = [text[i:i + CHUNK_SIZE] for i in range(0, len(text), CHUNK_SIZE)]
    chunk_summaries = []
    for i, chunk in enumerate(chunks[:6]): 
        partial = llm(
            system_prompt=(
                'You are a technical document analyst. Summarize this section comprehensively. '
                'Extract ALL key concepts, facts, definitions, methods, and results. '
                'Use structured bullet points. Be thorough — do not omit details.'
            ),
            user_prompt=(
                f'Section {i + 1}:\n{chunk}\n\n'
                'Write a thorough structured summary of this section.'
            ),
            max_tokens=1500,
            temperature=0.2
        )
        chunk_summaries.append(f'### Section {i + 1}\n{partial}')

    
    combined = '\n\n'.join(chunk_summaries)
    return llm(
        system_prompt=(
            'You are an expert technical writer. Synthesize section-by-section summaries into '
            'a single comprehensive, well-structured document summary. '
            'Be detailed and thorough — do not omit significant content. Length is not a concern.'
        ),
        user_prompt=(
            f'Section summaries:\n{combined}\n\n'
            'Create a unified comprehensive summary with these sections:\n\n'
            '## Overview\n'
            'Detailed description of the document — its purpose, scope, and subject (4-6 sentences).\n\n'
            '## Key Concepts & Definitions\n'
            'List and briefly explain all major concepts, terms, and definitions.\n\n'
            '## Core Topics Covered\n'
            'For each major topic, write a paragraph with full detail.\n\n'
            '## Methodology / Approach\n'
            'Describe methods, algorithms, processes, or frameworks discussed (skip if N/A).\n\n'
            '## Important Facts & Results\n'
            'All significant findings, statistics, requirements, dates, and results.\n\n'
            '## Critical Details\n'
            'Formulas, comparisons, constraints, pros/cons, technical specifications.\n\n'
            '## Conclusion / Takeaways\n'
            'Key takeaways and conclusions.\n\n'
            'Be comprehensive. Do not truncate any section.'
        ),
        max_tokens=3000,
        temperature=0.2
    )

def _summarize_chunk(text):
    return llm(
        system_prompt=(
            'You are an expert technical document summarizer. '
            'Produce a thorough, well-structured summary. '
            'Do not skip important content — length is not a constraint.'
        ),
        user_prompt=(
            f'Document:\n{text}\n\n'
            'Write a comprehensive structured summary with these sections:\n\n'
            '## Overview\n'
            'Detailed description of the document — its purpose, scope, and subject (4-6 sentences).\n\n'
            '## Key Concepts & Definitions\n'
            'List and explain all major concepts, terms, and definitions.\n\n'
            '## Core Topics Covered\n'
            'For each major topic, write a paragraph with full detail.\n\n'
            '## Methodology / Approach\n'
            'Describe methods, algorithms, processes, or frameworks discussed (skip if N/A).\n\n'
            '## Important Facts & Results\n'
            'All significant findings, statistics, requirements, dates, and results.\n\n'
            '## Critical Details\n'
            'Formulas, comparisons, constraints, pros/cons, technical specifications.\n\n'
            '## Conclusion / Takeaways\n'
            'Key takeaways and conclusions.\n\n'
            'Be thorough. Do not truncate any section.'
        ),
        max_tokens=3000,
        temperature=0.2
    )

def generate_quiz(text, num_questions=25):
    raw = llm(
        system_prompt=(
            'You are an expert technical quiz generator. Your ONLY job is to generate challenging, '
            'deep technical MCQ questions strictly based on the document content. '
            'STRICT RULES you MUST follow:\n'
            '1. Ask ONLY conceptual, technical questions about the subject matter — definitions, '
            '   mechanisms, algorithms, formulas, comparisons, applications, advantages/disadvantages.\n'
            '2. NEVER ask: which page covers a topic, where is a topic found, what chapter/section '
            '   discusses something, or any question about document structure, layout, or location.\n'
            '3. Cover as many distinct topics from the document as possible.\n'
            '4. Generate AT LEAST 2 questions from every major topic found in the document.\n'
            '5. Return ONLY valid JSON. No markdown, no code blocks, no extra text.'
        ),
        user_prompt=(
            f'Document content:\n{text[:6000]}\n\n'
            f'Generate exactly {num_questions} multiple choice questions. '
            'Return a JSON array where each object has EXACTLY these fields:\n'
            '{"question": "A clear technical question?", '
            '"options": ["A) ...", "B) ...", "C) ...", "D) ..."], '
            '"answer": "A", '
            '"topic": "Short topic name (2-4 words)", '
            '"explanation": "Concise explanation of why the answer is correct"}\n\n'
            'Requirements:\n'
            f'- Exactly {num_questions} questions\n'
            '- At least 2 questions per major topic\n'
            '- Questions must test UNDERSTANDING, not document navigation\n'
            '- Options must be plausible and distinct\n'
            '- "answer" must be ONLY the letter: A, B, C, or D\n'
            'RETURN ONLY THE JSON ARRAY. NO OTHER TEXT WHATSOEVER.'
        ),
        max_tokens=4000,
        temperature=0.3
    )
    raw = re.sub(r'^```[a-z]*\n?', '', raw.strip())
    raw = re.sub(r'```$', '', raw.strip())
    try:
        questions = json.loads(raw)
        validated = []
        for q in questions:
            if all(k in q for k in ('question', 'options', 'answer', 'topic')):
                validated.append(q)
        if len(validated) < 5:
            raise ValueError(f'Too few valid questions parsed: {len(validated)}')
        return validated
    except Exception as e:
        print(f'⚠️ JSON parse error: {e}\nRaw snippet: {raw[:400]}')
        return []

def evaluate_quiz(questions, user_answers, doc_full_text):
    results   = []
    correct   = 0
    topic_map = {}

    for i, (q, ua) in enumerate(zip(questions, user_answers)):
        is_correct = ua.upper() == q['answer'].upper()
        if is_correct:
            correct += 1
        topic = q.get('topic', 'General')
        if topic not in topic_map:
            topic_map[topic] = {'correct': 0, 'total': 0}
        topic_map[topic]['total']   += 1
        topic_map[topic]['correct'] += int(is_correct)
        results.append({
            'q_num':      i + 1,
            'question':   q['question'],
            'user_ans':   ua.upper(),
            'correct_ans':q['answer'].upper(),
            'is_correct': is_correct,
            'topic':      topic,
            'explanation':q.get('explanation', ''),
        })

    score_pct = correct / max(len(questions), 1) * 100
    strong_topics = [t for t, v in topic_map.items() if v['correct']/v['total'] >= 0.7]
    weak_topics   = [t for t, v in topic_map.items() if v['correct']/v['total'] <  0.5]
    ok_topics     = [t for t, v in topic_map.items() if t not in strong_topics + weak_topics]

    suggestions = ''
    if weak_topics:
        suggestions = llm(
            system_prompt='You are a helpful study coach. Give specific, actionable advice.',
            user_prompt=(
                f'A student scored {score_pct:.0f}% on a quiz about this document:\n'
                f'{doc_full_text[:1500]}\n\n'
                f'They struggled with these topics: {", ".join(weak_topics)}\n'
                f'They did well on: {", ".join(strong_topics) or "none yet"}\n\n'
                'Give 3-5 specific, practical study suggestions to improve the weak topics. '
                'Reference specific content from the document if possible. Be encouraging.'
            ),
            max_tokens=600,
            temperature=0.5
        )

    return {
        'score':          score_pct,
        'correct':        correct,
        'total':          len(questions),
        'results':        results,
        'topic_map':      topic_map,
        'strong_topics':  strong_topics,
        'weak_topics':    weak_topics,
        'ok_topics':      ok_topics,
        'suggestions':    suggestions,
    }

def process_pdf_logic(doc_id: str, pdf_path: str):
    try:
        JOBS[doc_id] = {'status': 'processing', 'stage': 'extracting text...'}
        pages = extract_pages(pdf_path)
        page1_text = pages[0] if pages else ''
        full_text = '\n\n'.join(pages)
        chunks = make_chunks(full_text)
        
        JOBS[doc_id]['stage'] = 'building vector index...'
        build_index(chunks, doc_id)
        
        JOBS[doc_id]['stage'] = 'running AI pipelines...'
        
        results = {'summary': '', 'questions': [], 'error': ''}

        def run_summary():
            try:
                results['summary'] = generate_summary(full_text)
            except Exception as e:
                results['error'] += f'Summary error: {e}; '

        def run_quiz():
            try:
                results['questions'] = generate_quiz(full_text, num_questions=25)
            except Exception as e:
                results['error'] += f'Quiz error: {e}; '

        t1 = threading.Thread(target=run_summary)
        t2 = threading.Thread(target=run_quiz)
        t1.start()
        t2.start()
        t1.join()
        t2.join()

        JOBS[doc_id] = {
            'status': 'completed',
            'summary': results['summary'],
            'questions': results['questions'],
            'error': results['error']
        }
    except Exception as e:
        JOBS[doc_id] = {'status': 'failed', 'error': str(e)}

    db = SessionLocal()
    try:
        doc = db.query(Document).filter(Document.doc_id == doc_id).first()
        if doc:
            jstatus = JOBS[doc_id]
            doc.status = jstatus['status']
            if jstatus['status'] == 'completed':
                doc.summary = jstatus.get('summary', '')
                doc.questions = jstatus.get('questions', [])
            doc.error = jstatus.get('error', '')
            db.commit()
    except Exception as db_e:
        print(f"Failed to update db doc_id {doc_id}: {db_e}")
    finally:
        db.close()

def get_job_status(doc_id: str):
    return JOBS.get(doc_id)
