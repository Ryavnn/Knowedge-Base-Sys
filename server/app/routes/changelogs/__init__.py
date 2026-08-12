from flask import Blueprint

changelogs_bp = Blueprint("changelogs", __name__)

from app.routes.changelogs import routes
