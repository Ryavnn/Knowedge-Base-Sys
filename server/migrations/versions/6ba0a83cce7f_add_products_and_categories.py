"""Add products and categories

Revision ID: 6ba0a83cce7f
Revises: bcf7be821877
Create Date: 2026-07-23 12:08:54.006665
"""

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql
import pgvector


# revision identifiers, used by Alembic.
revision = "6ba0a83cce7f"
down_revision = "bcf7be821877"
branch_labels = None
depends_on = None


def upgrade():
    conn = op.get_bind()
    inspector = sa.inspect(conn)

    existing_tables = set(inspector.get_table_names())

    # ================================================================
    # 1. CREATE PRODUCTS TABLE
    # ================================================================

    if "products" not in existing_tables:
        op.create_table(
            "products",
            sa.Column(
                "id",
                postgresql.UUID(as_uuid=True),
                primary_key=True,
                nullable=False,
            ),
            sa.Column(
                "name",
                sa.String(255),
                nullable=False,
            ),
            sa.Column(
                "slug",
                sa.String(300),
                nullable=False,
            ),
            sa.Column(
                "description",
                sa.Text(),
                nullable=True,
            ),
            sa.Column(
                "created_at",
                sa.DateTime(timezone=True),
                server_default=sa.text("now()"),
                nullable=False,
            ),
            sa.Column(
                "updated_at",
                sa.DateTime(timezone=True),
                server_default=sa.text("now()"),
                nullable=False,
            ),
            sa.UniqueConstraint("slug", name="products_slug_key"),
        )

    # Index for product slug
    existing_indexes = {
        index["name"]
        for index in inspector.get_indexes("products")
    }

    if "ix_products_slug" not in existing_indexes:
        op.create_index(
            "ix_products_slug",
            "products",
            ["slug"],
            unique=False,
        )

    # ================================================================
    # 2. CREATE CATEGORIES TABLE
    # ================================================================

    # Refresh table list
    inspector = sa.inspect(conn)
    existing_tables = set(inspector.get_table_names())

    if "categories" not in existing_tables:
        op.create_table(
            "categories",
            sa.Column(
                "id",
                postgresql.UUID(as_uuid=True),
                primary_key=True,
                nullable=False,
            ),
            sa.Column(
                "name",
                sa.String(255),
                nullable=False,
            ),
            sa.Column(
                "slug",
                sa.String(300),
                nullable=False,
            ),
            sa.Column(
                "description",
                sa.Text(),
                nullable=True,
            ),
            sa.Column(
                "product_id",
                postgresql.UUID(as_uuid=True),
                nullable=False,
            ),
            sa.Column(
                "created_at",
                sa.DateTime(timezone=True),
                server_default=sa.text("now()"),
                nullable=False,
            ),
            sa.Column(
                "updated_at",
                sa.DateTime(timezone=True),
                server_default=sa.text("now()"),
                nullable=False,
            ),
            sa.ForeignKeyConstraint(
                ["product_id"],
                ["products.id"],
                name="categories_product_id_fkey",
                ondelete="CASCADE",
            ),
            sa.UniqueConstraint(
                "product_id",
                "slug",
                name="uix_product_category_slug",
            ),
        )

    # Category indexes
    inspector = sa.inspect(conn)
    existing_indexes = {
        index["name"]
        for index in inspector.get_indexes("categories")
    }

    if "ix_categories_slug" not in existing_indexes:
        op.create_index(
            "ix_categories_slug",
            "categories",
            ["slug"],
            unique=False,
        )

    if "ix_categories_product_id" not in existing_indexes:
        op.create_index(
            "ix_categories_product_id",
            "categories",
            ["product_id"],
            unique=False,
        )

    # ================================================================
    # 3. ADD product_id TO ARTICLES
    # ================================================================

    inspector = sa.inspect(conn)

    article_columns = {
        column["name"]
        for column in inspector.get_columns("articles")
    }

    if "product_id" not in article_columns:

        # Add temporarily nullable so existing articles don't break.
        op.add_column(
            "articles",
            sa.Column(
                "product_id",
                postgresql.UUID(as_uuid=True),
                nullable=True,
            ),
        )

        # Check whether there are existing articles.
        article_count = conn.execute(
            sa.text("SELECT COUNT(*) FROM articles")
        ).scalar()

        if article_count and article_count > 0:

            # Find/create a default product.
            default_product_id = conn.execute(
                sa.text(
                    """
                    SELECT id
                    FROM products
                    WHERE slug = 'general'
                    LIMIT 1
                    """
                )
            ).scalar()

            if default_product_id is None:

                default_product_id = conn.execute(
                    sa.text("SELECT gen_random_uuid()")
                ).scalar()

                conn.execute(
                    sa.text(
                        """
                        INSERT INTO products
                            (id, name, slug, description)
                        VALUES
                            (:id, :name, :slug, :description)
                        """
                    ),
                    {
                        "id": default_product_id,
                        "name": "General",
                        "slug": "general",
                        "description": "Default product for existing articles.",
                    },
                )

            # Assign existing articles to General.
            conn.execute(
                sa.text(
                    """
                    UPDATE articles
                    SET product_id = :product_id
                    WHERE product_id IS NULL
                    """
                ),
                {
                    "product_id": default_product_id
                },
            )

        # Now enforce NOT NULL.
        op.alter_column(
            "articles",
            "product_id",
            existing_type=postgresql.UUID(as_uuid=True),
            nullable=False,
        )

    # ================================================================
    # 4. ADD category_id TO ARTICLES
    # ================================================================

    inspector = sa.inspect(conn)

    article_columns = {
        column["name"]
        for column in inspector.get_columns("articles")
    }

    if "category_id" not in article_columns:
        op.add_column(
            "articles",
            sa.Column(
                "category_id",
                postgresql.UUID(as_uuid=True),
                nullable=True,
            ),
        )

    # ================================================================
    # 5. ADD ARTICLES FOREIGN KEYS
    # ================================================================

    inspector = sa.inspect(conn)

    article_fks = {
        fk["name"]
        for fk in inspector.get_foreign_keys("articles")
        if fk["name"]
    }

    if "articles_product_id_fkey" not in article_fks:
        op.create_foreign_key(
            "articles_product_id_fkey",
            "articles",
            "products",
            ["product_id"],
            ["id"],
            ondelete="RESTRICT",
        )

    inspector = sa.inspect(conn)

    article_fks = {
        fk["name"]
        for fk in inspector.get_foreign_keys("articles")
        if fk["name"]
    }

    if "articles_category_id_fkey" not in article_fks:
        op.create_foreign_key(
            "articles_category_id_fkey",
            "articles",
            "categories",
            ["category_id"],
            ["id"],
            ondelete="SET NULL",
        )

    # ================================================================
    # 6. ARTICLE INDEXES
    # ================================================================

    inspector = sa.inspect(conn)

    article_indexes = {
        index["name"]
        for index in inspector.get_indexes("articles")
    }

    if "ix_articles_product_id" not in article_indexes:
        op.create_index(
            "ix_articles_product_id",
            "articles",
            ["product_id"],
            unique=False,
        )

    if "ix_articles_category_id" not in article_indexes:
        op.create_index(
            "ix_articles_category_id",
            "articles",
            ["category_id"],
            unique=False,
        )

    # ================================================================
    # 7. CHANGE ARTICLE CHUNKS EMBEDDING 2048 → 768
    # ================================================================

    inspector = sa.inspect(conn)

    if "article_chunks" in inspector.get_table_names():

        columns = inspector.get_columns("article_chunks")

        embedding_column = next(
            (
                column
                for column in columns
                if column["name"] == "embedding"
            ),
            None,
        )

        if embedding_column is not None:

            # IMPORTANT:
            # Existing 2048-dimensional embeddings cannot be converted
            # directly into 768-dimensional vectors.
            #
            # We clear existing embeddings and let the embedding retry
            # system regenerate them using the new 768-dimensional model.

            conn.execute(
                sa.text(
                    """
                    ALTER TABLE article_chunks
                    ALTER COLUMN embedding TYPE vector(768)
                    USING NULL::vector(768)
                    """
                )
            )

            # Reset embedding lifecycle state if the columns exist.
            chunk_columns = {
                column["name"]
                for column in inspector.get_columns("article_chunks")
            }

            if "embedding_status" in chunk_columns:
                conn.execute(
                    sa.text(
                        """
                        UPDATE article_chunks
                        SET embedding_status = 'pending',
                            embedded_at = NULL
                        """
                    )
                )

    # ================================================================
    # DONE
    # ================================================================


def downgrade():

    conn = op.get_bind()
    inspector = sa.inspect(conn)

    # ------------------------------------------------
    # Remove article foreign keys
    # ------------------------------------------------

    if "articles" in inspector.get_table_names():

        fks = {
            fk["name"]
            for fk in inspector.get_foreign_keys("articles")
            if fk["name"]
        }

        if "articles_category_id_fkey" in fks:
            op.drop_constraint(
                "articles_category_id_fkey",
                "articles",
                type_="foreignkey",
            )

        if "articles_product_id_fkey" in fks:
            op.drop_constraint(
                "articles_product_id_fkey",
                "articles",
                type_="foreignkey",
            )

        columns = {
            column["name"]
            for column in inspector.get_columns("articles")
        }

        if "category_id" in columns:
            op.drop_column("articles", "category_id")

        if "product_id" in columns:
            op.drop_column("articles", "product_id")

    # ------------------------------------------------
    # Restore embedding dimension
    # ------------------------------------------------

    inspector = sa.inspect(conn)

    if "article_chunks" in inspector.get_table_names():

        columns = {
            column["name"]
            for column in inspector.get_columns("article_chunks")
        }

        if "embedding" in columns:
            conn.execute(
                sa.text(
                    """
                    ALTER TABLE article_chunks
                    ALTER COLUMN embedding TYPE vector(2048)
                    USING NULL::vector(2048)
                    """
                )
            )

    # ------------------------------------------------
    # Drop categories
    # ------------------------------------------------

    inspector = sa.inspect(conn)

    if "categories" in inspector.get_table_names():
        op.drop_table("categories")

    # ------------------------------------------------
    # Drop products
    # ------------------------------------------------

    inspector = sa.inspect(conn)

    if "products" in inspector.get_table_names():
        op.drop_table("products")
