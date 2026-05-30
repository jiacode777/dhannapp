import uvicorn
from app.main import app
import os
import sys

if __name__ == "__main__":
    # Ensure the working directory is the one where the exe is
    if getattr(sys, 'frozen', False):
        os.chdir(os.path.dirname(sys.executable))
    
    print("Backend server starting on http://127.0.0.1:8000")
    uvicorn.run("app.main:app", host="127.0.0.1", port=8000, reload=False)
