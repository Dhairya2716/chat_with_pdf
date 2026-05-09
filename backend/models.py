from sqlalchemy import Column, Integer, String, Boolean, Text, ForeignKey, JSON
from sqlalchemy.orm import relationship
from database import Base

class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    username = Column(String, unique=True, index=True)
    password_hash = Column(String)
    role = Column(String, default="user") 

    documents = relationship("Document", back_populates="uploader")

class Document(Base):
    __tablename__ = "documents"

    id = Column(Integer, primary_key=True, index=True)
    doc_id = Column(String, unique=True, index=True) 
    filename = Column(String)
    file_path = Column(String)
    is_global = Column(Boolean, default=False)
    
    # Pre-computed/cached results
    status = Column(String, default="uploaded")
    summary = Column(Text, nullable=True)
    questions = Column(JSON, nullable=True)
    error = Column(Text, nullable=True)

    uploader_id = Column(Integer, ForeignKey("users.id"))
    uploader = relationship("User", back_populates="documents")
