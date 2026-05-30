from fastapi import APIRouter, Depends, HTTPException
from app.services.mythos_service import mythos_service
from pydantic import BaseModel

router = APIRouter(prefix="/mythos", tags=["mythos"])

class AnalysisRequest(BaseModel):
    data: str

class AnalysisResponse(BaseModel):
    summary: str

@router.post("/analyze", response_model=AnalysisResponse)
async def analyze_data(request: AnalysisRequest):
    try:
        summary = mythos_service.analyze_lab_data(request.data)
        return AnalysisResponse(summary=summary)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/status")
async def get_status():
    return {"status": "Mythos model loaded", "config": mythos_service.config.__dict__}
