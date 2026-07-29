from app import create_app
from app.extensions import db
from app.models.product import Product
from app.models.category import Category
import re

app = create_app()

def slugify(text):
    slug = text.lower().strip()
    slug = re.sub(r"[^\w\s-]", "", slug)
    slug = re.sub(r"[\s_]+", "-", slug)
    return slug.strip("-")

products = [
    "Antigravity IDE",
    "Antigravity CLI",
    "SDK",
    "API",
    "Billing",
    "Authentication"
]

categories = [
    "Getting Started",
    "Installation",
    "Administration",
    "User Guide",
    "Troubleshooting",
    "API Reference",
    "Best Practices",
    "FAQ",
    "Release Notes"
]

with app.app_context():
    for p_name in products:
        p_slug = slugify(p_name)
        p = Product.query.filter_by(slug=p_slug).first()
        if not p:
            p = Product(name=p_name, slug=p_slug, description=f"{p_name} product")
            db.session.add(p)
            db.session.flush()
        
        for c_name in categories:
            c_slug = slugify(f"{p_name} {c_name}")
            c = Category.query.filter_by(slug=c_slug).first()
            if not c:
                c = Category(name=c_name, slug=c_slug, product_id=p.id, description=c_name)
                db.session.add(c)
                
    db.session.commit()
    print("Database seeded with products and categories.")
