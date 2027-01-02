from datetime import date
from typing import Literal
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, ConfigDict, Field
from auth import get_current_user
from task import TaskService

router = APIRouter(prefix="/tasks", tags=["tasks"])
service = TaskService()


class TaskData(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)
    title: str = Field(min_length=1, max_length=150, pattern=r"^[^\x00]+$")
    due_date: date
    subject_id: int | None = Field(None, ge=1, le=2147483647)
    priority: Literal["low", "medium", "high"] = "medium"
    status: Literal["pending", "in_progress", "completed"] = "pending"


@router.get("")
def list_tasks(user=Depends(get_current_user)):
    return service.list(user["id"])


@router.post("", status_code=201)
def create_task(data: TaskData, user=Depends(get_current_user)):
    return service.create(user["id"], data)


@router.put("/{task_id}")
def update_task(task_id: int, data: TaskData, user=Depends(get_current_user)):
    task = service.update(user["id"], task_id, data)
    if not task:
        raise HTTPException(404, "Task not found.")
    return task


@router.delete("/{task_id}")
def delete_task(task_id: int, user=Depends(get_current_user)):
    if not service.delete(user["id"], task_id):
        raise HTTPException(404, "Task not found.")
    return {"message": "Task deleted."}