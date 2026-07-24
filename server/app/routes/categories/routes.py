from flask import request, jsonify
from app.extensions import db
from app.models.category import Category
from app.routes.categories import categories_bp

@categories_bp.route("", methods=["GET"], strict_slashes=False)
@categories_bp.route("/", methods=["GET"], strict_slashes=False)
def list_categories():
    product_id = request.args.get("product_id")
    query = Category.query
    if product_id:
        query = query.filter_by(product_id=product_id)
    categories = query.order_by(Category.name).all()
    return jsonify([c.to_dict() for c in categories]), 200

@categories_bp.route("/<uuid:category_id>", methods=["GET"])
def get_category(category_id):
    category = Category.query.get_or_404(category_id)
    return jsonify(category.to_dict()), 200

@categories_bp.route("", methods=["POST"], strict_slashes=False)
@categories_bp.route("/", methods=["POST"], strict_slashes=False)
def create_category():
    data = request.get_json() or {}
    if not data.get("name") or not data.get("product_id"):
        return jsonify({"error": "name and product_id are required"}), 400
    
    slug = Category.build_unique_slug(data["name"], data["product_id"])
    
    category = Category(
        name=data["name"],
        slug=slug,
        description=data.get("description"),
        product_id=data["product_id"]
    )
    db.session.add(category)
    db.session.commit()
    
    return jsonify(category.to_dict()), 201

@categories_bp.route("/<uuid:category_id>", methods=["PUT"])
def update_category(category_id):
    category = Category.query.get_or_404(category_id)
    data = request.get_json() or {}
    
    if "name" in data:
        category.name = data["name"]
        category.slug = Category.build_unique_slug(category.name, category.product_id, exclude_id=category.id)
    if "description" in data:
        category.description = data["description"]
        
    db.session.commit()
    return jsonify(category.to_dict()), 200

@categories_bp.route("/<uuid:category_id>", methods=["DELETE"])
def delete_category(category_id):
    category = Category.query.get_or_404(category_id)
    db.session.delete(category)
    db.session.commit()
    return "", 204
