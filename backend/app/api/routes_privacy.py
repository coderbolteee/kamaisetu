from fastapi import APIRouter, Depends
from fastapi.responses import JSONResponse

from app.core.security import AuthenticatedUser, get_current_user
from app.services.repository import repo

router = APIRouter(prefix="/api/account", tags=["privacy"])


@router.get("/export")
def export_my_data(current_user: AuthenticatedUser = Depends(get_current_user)):
    """Export all data owned by the authenticated rider as JSON."""
    data = repo.export_user_data(current_user.user_id)
    return JSONResponse(
        content=data,
        headers={
            "Content-Disposition": 'attachment; filename="KamaiSetu_Data_Export.json"'
        },
    )


@router.delete("")
def delete_my_account_data(current_user: AuthenticatedUser = Depends(get_current_user)):
    """Permanently delete all stored records for the authenticated rider."""
    deleted = repo.delete_all_user_data(current_user.user_id)
    return {"deleted": True, "removed_records": deleted}
