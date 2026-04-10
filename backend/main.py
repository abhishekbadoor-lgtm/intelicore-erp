from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
import models
from database import engine
from routers import auth_router

# Create Database tables
models.Base.metadata.create_all(bind=engine)

app = FastAPI(title="AI-Enhanced ERP System API")

# Configure CORS for Next.js frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include Routers
app.include_router(auth_router.router)

@app.get("/")
def read_root():
    return {"message": "Welcome to the AI-Enhanced ERP Backend API"}

# To run: uvicorn main:app --reload
