from flask import request, jsonify
from app.extensions import db
from app.models.product import Product
from app.routes.products import products_bp

@products_bp.route("", methods=["GET"], strict_slashes=False)
@products_bp.route("/", methods=["GET"], strict_slashes=False)
def get_products():
    products = Product.query.order_by(Product.name).all()
    return jsonify([p.to_dict() for p in products]), 200

@products_bp.route("/<uuid:product_id>", methods=["GET"])
def get_product(product_id):
    product = Product.query.get_or_404(product_id)
    return jsonify(product.to_dict()), 200

@products_bp.route("", methods=["POST"], strict_slashes=False)
@products_bp.route("/", methods=["POST"], strict_slashes=False)
def create_product():
    data = request.get_json() or {}
    if not data.get("name"):
        return jsonify({"error": "name is required"}), 400
    
    slug = Product.build_unique_slug(data["name"])
    
    product = Product(
        name=data["name"],
        slug=slug,
        description=data.get("description")
    )
    db.session.add(product)
    db.session.commit()
    
    return jsonify(product.to_dict()), 201

@products_bp.route("/<uuid:product_id>", methods=["PUT"])
def update_product(product_id):
    product = Product.query.get_or_404(product_id)
    data = request.get_json() or {}
    
    if "name" in data:
        product.name = data["name"]
        product.slug = Product.build_unique_slug(product.name, exclude_id=product.id)
    if "description" in data:
        product.description = data["description"]
        
    db.session.commit()
    return jsonify(product.to_dict()), 200

@products_bp.route("/<uuid:product_id>", methods=["DELETE"])
def delete_product(product_id):
    product = Product.query.get_or_404(product_id)
    db.session.delete(product)
    db.session.commit()
    return "", 204
