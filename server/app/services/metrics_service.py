"""
services/metrics_service.py
────────────────────────────
Business logic for all dashboard metrics.

Provides:
  • System-wide overview metrics (article counts by status, user counts, etc.)
  • Article pipeline / activity over time (monthly breakdown)
  • Content health distribution (status breakdown with percentages)
  • Aggregated feedback & rating metrics
  • Stale article detection (articles not reviewed in N days)
  • Per-editor performance metrics

All methods return plain dicts ready to be JSON-serialised.
"""
import logging
from datetime import datetime, timezone, timedelta
from typing import Optional

from sqlalchemy import func, cast, Date, distinct

from app.extensions import db
from app.models.article import Article, ArticleStatus
from app.models.article_review import ArticleReview, ReviewOutcome
from app.models.article_feedback import ArticleFeedback
from app.models.user import User, UserRole

logger = logging.getLogger(__name__)

# Articles older than this many days without review are considered stale
STALE_DAYS = 180


class MetricsService:
    """Static service class for all metrics / analytics operations."""

    # ════════════════════════════════════════════════════════
    # SECTION 1 – Dashboard Overview
    # ════════════════════════════════════════════════════════

    @staticmethod
    def get_overview() -> dict:
        """
        Return system-wide counts for the dashboard top cards.

        Returns:
            {
              total_articles: int,
              published:       int,
              pending_review:  int,
              drafts:          int,
              rejected:        int,
              archived:        int,
              total_users:     int,
              total_editors:   int,
              total_feedback:  int,
              avg_rating:      float | None,
              helpful_pct:     float,
              stale_articles:  int,
              editorial_reviews: int,
            }
        """
        # Article counts by status
        status_counts = (
            db.session.query(Article.status, func.count(Article.id))
            .group_by(Article.status)
            .all()
        )
        counts_map = {str(s.value if hasattr(s, 'value') else s): c for s, c in status_counts}

        total_articles  = sum(counts_map.values())
        published       = counts_map.get("published", 0)
        pending_review  = counts_map.get("pending_review", 0)
        drafts          = counts_map.get("draft", 0)
        rejected        = counts_map.get("rejected", 0)
        archived        = counts_map.get("archived", 0)

        # User counts
        total_users   = User.query.filter_by(is_active=True).count()
        total_editors = User.query.filter_by(role=UserRole.EDITOR, is_active=True).count()

        # Stale articles: published but not reviewed for STALE_DAYS days
        cutoff = datetime.now(timezone.utc) - timedelta(days=STALE_DAYS)
        stale_articles = (
            Article.query
            .filter(
                Article.status == ArticleStatus.PUBLISHED,
                (Article.last_reviewed_at == None) |  # noqa: E711
                (Article.last_reviewed_at < cutoff),
            )
            .count()
        )

        # Feedback stats
        total_feedback = ArticleFeedback.query.count()
        helpful_count  = ArticleFeedback.query.filter_by(is_helpful=True).count()
        helpful_pct    = round((helpful_count / total_feedback) * 100, 1) if total_feedback else 0.0

        ratings_result = db.session.query(func.avg(ArticleFeedback.rating)).scalar()
        avg_rating     = round(float(ratings_result), 2) if ratings_result else None

        # Editorial review count
        editorial_reviews = ArticleReview.query.count()

        return {
            "total_articles":    total_articles,
            "published":         published,
            "pending_review":    pending_review,
            "drafts":            drafts,
            "rejected":          rejected,
            "archived":          archived,
            "total_users":       total_users,
            "total_editors":     total_editors,
            "total_feedback":    total_feedback,
            "avg_rating":        avg_rating,
            "helpful_pct":       helpful_pct,
            "stale_articles":    stale_articles,
            "editorial_reviews": editorial_reviews,
        }

    # ════════════════════════════════════════════════════════
    # SECTION 2 – Article Activity Over Time
    # ════════════════════════════════════════════════════════

    @staticmethod
    def get_activity_over_time(months: int = 6) -> list:
        """
        Return monthly article pipeline activity for the last N months.

        Each item: { month: "YYYY-MM", published: N, pending: N, drafts: N }
        Ordered oldest → newest.
        """
        months = min(max(months, 1), 24)  # clamp 1–24
        cutoff = datetime.now(timezone.utc) - timedelta(days=months * 30)

        # Pull all articles created within the window
        articles = (
            Article.query
            .filter(Article.created_at >= cutoff)
            .with_entities(Article.status, Article.created_at)
            .all()
        )

        # Bucket by YYYY-MM
        bucket: dict[str, dict] = {}
        for status, created_at in articles:
            if created_at is None:
                continue
            key = created_at.strftime("%Y-%m")
            if key not in bucket:
                bucket[key] = {"month": key, "published": 0, "pending": 0, "drafts": 0}
            status_val = status.value if hasattr(status, "value") else str(status)
            if status_val == "published":
                bucket[key]["published"] += 1
            elif status_val == "pending_review":
                bucket[key]["pending"] += 1
            elif status_val == "draft":
                bucket[key]["drafts"] += 1

        # Sort chronologically
        return sorted(bucket.values(), key=lambda x: x["month"])

    # ════════════════════════════════════════════════════════
    # SECTION 3 – Content Health Distribution
    # ════════════════════════════════════════════════════════

    @staticmethod
    def get_content_health() -> dict:
        """
        Return article status distribution and stale count for the donut chart.

        Returns:
            {
              total: int,
              distribution: [
                { status: str, count: int, percentage: float },
                ...
              ],
              stale_articles: int,
            }
        """
        status_counts = (
            db.session.query(Article.status, func.count(Article.id))
            .group_by(Article.status)
            .all()
        )

        total = sum(c for _, c in status_counts)
        distribution = []
        for status, count in status_counts:
            status_val = status.value if hasattr(status, "value") else str(status)
            distribution.append({
                "status":     status_val,
                "count":      count,
                "percentage": round((count / total) * 100, 1) if total else 0.0,
            })

        # Sort by count descending
        distribution.sort(key=lambda x: x["count"], reverse=True)

        cutoff = datetime.now(timezone.utc) - timedelta(days=STALE_DAYS)
        stale_articles = (
            Article.query
            .filter(
                Article.status == ArticleStatus.PUBLISHED,
                (Article.last_reviewed_at == None) |  # noqa: E711
                (Article.last_reviewed_at < cutoff),
            )
            .count()
        )

        return {
            "total":          total,
            "distribution":   distribution,
            "stale_articles": stale_articles,
        }

    # ════════════════════════════════════════════════════════
    # SECTION 4 – Feedback & Rating Metrics
    # ════════════════════════════════════════════════════════

    @staticmethod
    def get_feedback_metrics() -> dict:
        """
        Return aggregated feedback and rating statistics.

        Returns:
            {
              total_feedback:    int,
              helpful_count:     int,
              unhelpful_count:   int,
              helpful_pct:       float,
              avg_rating:        float | None,
              rating_distribution: { "1": N, "2": N, ... "5": N },
              editorial_reviews:  int,
              approval_count:     int,
              rejection_count:    int,
              changes_requested:  int,
              top_rated_articles: [ { article_id, title, avg_rating, feedback_count }, ... ],
              recent_feedback:    [ ArticleFeedback.to_dict(), ... ],  # last 5
            }
        """
        total_feedback  = ArticleFeedback.query.count()
        helpful_count   = ArticleFeedback.query.filter_by(is_helpful=True).count()
        unhelpful_count = total_feedback - helpful_count
        helpful_pct     = round((helpful_count / total_feedback) * 100, 1) if total_feedback else 0.0

        avg_rating_raw  = db.session.query(func.avg(ArticleFeedback.rating)).scalar()
        avg_rating      = round(float(avg_rating_raw), 2) if avg_rating_raw else None

        # Rating distribution (1–5)
        rating_dist_raw = (
            db.session.query(ArticleFeedback.rating, func.count(ArticleFeedback.id))
            .filter(ArticleFeedback.rating.isnot(None))
            .group_by(ArticleFeedback.rating)
            .all()
        )
        rating_distribution = {str(i): 0 for i in range(1, 6)}
        for r, c in rating_dist_raw:
            if r:
                rating_distribution[str(r)] = c

        # Editorial review breakdown by outcome
        editorial_reviews = ArticleReview.query.count()
        outcome_counts_raw = (
            db.session.query(ArticleReview.outcome, func.count(ArticleReview.id))
            .group_by(ArticleReview.outcome)
            .all()
        )
        outcome_map = {
            (o.value if hasattr(o, "value") else str(o)): c
            for o, c in outcome_counts_raw
        }
        approval_count    = outcome_map.get("approved", 0)
        rejection_count   = outcome_map.get("rejected", 0)
        changes_requested = outcome_map.get("changes_requested", 0)

        # Top-5 rated articles
        top_rated_raw = (
            db.session.query(
                ArticleFeedback.article_id,
                func.avg(ArticleFeedback.rating).label("avg_rating"),
                func.count(ArticleFeedback.id).label("feedback_count"),
            )
            .filter(ArticleFeedback.rating.isnot(None))
            .group_by(ArticleFeedback.article_id)
            .order_by(func.avg(ArticleFeedback.rating).desc())
            .limit(5)
            .all()
        )
        top_rated_articles = []
        for article_id, avg_r, f_count in top_rated_raw:
            article = Article.query.get(article_id)
            top_rated_articles.append({
                "article_id":      str(article_id),
                "title":           article.title if article else "Unknown",
                "slug":            article.slug if article else None,
                "avg_rating":      round(float(avg_r), 2) if avg_r else None,
                "feedback_count":  f_count,
            })

        # 5 most recent viewer feedback entries
        recent_feedback = (
            ArticleFeedback.query
            .order_by(ArticleFeedback.created_at.desc())
            .limit(5)
            .all()
        )

        return {
            "total_feedback":      total_feedback,
            "helpful_count":       helpful_count,
            "unhelpful_count":     unhelpful_count,
            "helpful_pct":         helpful_pct,
            "avg_rating":          avg_rating,
            "rating_distribution": rating_distribution,
            "editorial_reviews":   editorial_reviews,
            "approval_count":      approval_count,
            "rejection_count":     rejection_count,
            "changes_requested":   changes_requested,
            "top_rated_articles":  top_rated_articles,
            "recent_feedback":     [f.to_dict() for f in recent_feedback],
        }

    # ════════════════════════════════════════════════════════
    # SECTION 5 – Stale Articles
    # ════════════════════════════════════════════════════════

    @staticmethod
    def get_stale_articles(threshold_days: int = STALE_DAYS) -> dict:
        """
        Return a list of published articles past their review deadline.

        An article is considered stale when:
          - It is PUBLISHED, AND
          - last_reviewed_at is NULL or older than threshold_days days ago.

        Returns:
            {
              threshold_days: int,
              total:          int,
              articles:       [ { id, title, slug, published_at, last_reviewed_at, days_since_review }, ... ]
            }
        """
        cutoff = datetime.now(timezone.utc) - timedelta(days=threshold_days)
        stale = (
            Article.query
            .filter(
                Article.status == ArticleStatus.PUBLISHED,
                (Article.last_reviewed_at == None) |  # noqa: E711
                (Article.last_reviewed_at < cutoff),
            )
            .order_by(Article.last_reviewed_at.asc().nullsfirst())
            .all()
        )

        now = datetime.now(timezone.utc)
        results = []
        for a in stale:
            if a.last_reviewed_at:
                lra = a.last_reviewed_at
                if lra.tzinfo is None:
                    lra = lra.replace(tzinfo=timezone.utc)
                days_since = (now - lra).days
            else:
                pub = a.published_at
                if pub:
                    if pub.tzinfo is None:
                        pub = pub.replace(tzinfo=timezone.utc)
                    days_since = (now - pub).days
                else:
                    ca = a.created_at
                    if ca and ca.tzinfo is None:
                        ca = ca.replace(tzinfo=timezone.utc)
                    days_since = (now - ca).days if ca else None

            results.append({
                "id":               str(a.id),
                "title":            a.title,
                "slug":             a.slug,
                "author":           a.author.full_name if a.author else None,
                "published_at":     a.published_at.isoformat() if a.published_at else None,
                "last_reviewed_at": a.last_reviewed_at.isoformat() if a.last_reviewed_at else None,
                "days_since_review": days_since,
            })

        return {
            "threshold_days": threshold_days,
            "total":          len(results),
            "articles":       results,
        }

    # ════════════════════════════════════════════════════════
    # SECTION 6 – Per-Editor Performance
    # ════════════════════════════════════════════════════════

    @staticmethod
    def get_editor_metrics(editor_id: str) -> dict:
        """
        Return content performance metrics for a specific editor.

        Includes:
          - Article counts by status
          - Total feedback received on their published articles
          - Average rating across their articles
          - Helpful percentage
          - List of their recent editorial reviews received
        """
        try:
            import uuid as _uuid
            uid = _uuid.UUID(str(editor_id))
        except (ValueError, AttributeError):
            from app.exceptions import ValidationError
            raise ValidationError("Invalid editor_id format.")

        editor = User.query.get(uid)
        if not editor:
            from app.exceptions import NotFoundError
            raise NotFoundError(f"User '{editor_id}' not found.")

        # Article counts by status for this editor
        status_counts = (
            db.session.query(Article.status, func.count(Article.id))
            .filter(Article.author_id == uid)
            .group_by(Article.status)
            .all()
        )
        counts_map = {str(s.value if hasattr(s, 'value') else s): c for s, c in status_counts}
        total_articles = sum(counts_map.values())

        # Collect published article IDs for this editor
        published_articles = (
            Article.query
            .filter_by(author_id=uid, status=ArticleStatus.PUBLISHED)
            .with_entities(Article.id, Article.title, Article.slug, Article.published_at)
            .all()
        )
        pub_ids = [a.id for a in published_articles]

        # Feedback on this editor's published articles
        total_feedback  = 0
        helpful_count   = 0
        all_ratings     = []

        if pub_ids:
            total_feedback = ArticleFeedback.query.filter(
                ArticleFeedback.article_id.in_(pub_ids)
            ).count()
            helpful_count = ArticleFeedback.query.filter(
                ArticleFeedback.article_id.in_(pub_ids),
                ArticleFeedback.is_helpful == True,  # noqa: E712
            ).count()

            ratings_raw = (
                db.session.query(ArticleFeedback.rating)
                .filter(
                    ArticleFeedback.article_id.in_(pub_ids),
                    ArticleFeedback.rating.isnot(None),
                )
                .all()
            )
            all_ratings = [r[0] for r in ratings_raw]

        avg_rating  = round(sum(all_ratings) / len(all_ratings), 2) if all_ratings else None
        helpful_pct = round((helpful_count / total_feedback) * 100, 1) if total_feedback else 0.0

        # Most recent editorial reviews on this editor's articles
        recent_reviews = (
            ArticleReview.query
            .filter(ArticleReview.article_id.in_(pub_ids))
            .order_by(ArticleReview.created_at.desc())
            .limit(5)
            .all()
        ) if pub_ids else []

        # Published articles summary
        articles_summary = [
            {
                "id":           str(a.id),
                "title":        a.title,
                "slug":         a.slug,
                "published_at": a.published_at.isoformat() if a.published_at else None,
            }
            for a in published_articles
        ]

        return {
            "editor": {
                "id":        str(editor.id),
                "full_name": editor.full_name,
                "email":     editor.email,
                "role":      editor.role.value,
            },
            "total_articles":  total_articles,
            "article_counts":  counts_map,
            "total_feedback":  total_feedback,
            "helpful_count":   helpful_count,
            "unhelpful_count": total_feedback - helpful_count,
            "helpful_pct":     helpful_pct,
            "avg_rating":      avg_rating,
            "recent_reviews":  [r.to_dict() for r in recent_reviews],
            "published_articles": articles_summary,
        }

    @staticmethod
    def get_all_editor_metrics() -> list:
        """
        Return lightweight performance metrics for all editors.
        Used for the admin dashboard editor-leaderboard view.
        """
        editors = User.query.filter_by(role=UserRole.EDITOR, is_active=True).all()
        results = []
        for editor in editors:
            pub_ids = [
                a.id for a in
                Article.query.filter_by(author_id=editor.id, status=ArticleStatus.PUBLISHED)
                .with_entities(Article.id)
                .all()
            ]
            total_articles  = Article.query.filter_by(author_id=editor.id).count()
            published_count = len(pub_ids)
            total_feedback  = 0
            helpful_count   = 0
            avg_rating      = None

            if pub_ids:
                total_feedback = ArticleFeedback.query.filter(
                    ArticleFeedback.article_id.in_(pub_ids)
                ).count()
                helpful_count = ArticleFeedback.query.filter(
                    ArticleFeedback.article_id.in_(pub_ids),
                    ArticleFeedback.is_helpful == True,  # noqa: E712
                ).count()
                avg_raw = db.session.query(func.avg(ArticleFeedback.rating)).filter(
                    ArticleFeedback.article_id.in_(pub_ids),
                    ArticleFeedback.rating.isnot(None),
                ).scalar()
                avg_rating = round(float(avg_raw), 2) if avg_raw else None

            helpful_pct = round((helpful_count / total_feedback) * 100, 1) if total_feedback else 0.0

            results.append({
                "editor_id":       str(editor.id),
                "full_name":       editor.full_name,
                "email":           editor.email,
                "total_articles":  total_articles,
                "published_count": published_count,
                "total_feedback":  total_feedback,
                "helpful_pct":     helpful_pct,
                "avg_rating":      avg_rating,
            })

        # Sort by published_count desc
        results.sort(key=lambda x: x["published_count"], reverse=True)
        return results

    # ════════════════════════════════════════════════════════
    # SECTION 7 – Editor Dashboard (consolidated)
    # ════════════════════════════════════════════════════════

    @staticmethod
    def get_editor_dashboard(editor_id: str) -> dict:
        """
        Return everything the editor dashboard overview needs in a single call.

        Includes:
          - Editor profile
          - Article counts by status
          - Reader feedback summary
          - Prioritised action items (changes requested, rejected, stale drafts)
          - Content pipeline distribution
          - Recent activity feed
          - Monthly publishing trend (last 6 months)
        """
        try:
            import uuid as _uuid
            uid = _uuid.UUID(str(editor_id))
        except (ValueError, AttributeError):
            from app.exceptions import ValidationError
            raise ValidationError("Invalid editor_id format.")

        editor = User.query.get(uid)
        if not editor:
            from app.exceptions import NotFoundError
            raise NotFoundError(f"User '{editor_id}' not found.")

        now = datetime.now(timezone.utc)

        # ── Article counts by status ──────────────────────────────
        status_counts = (
            db.session.query(Article.status, func.count(Article.id))
            .filter(Article.author_id == uid)
            .group_by(Article.status)
            .all()
        )
        counts_map = {
            str(s.value if hasattr(s, "value") else s): c
            for s, c in status_counts
        }
        total_articles = sum(counts_map.values())

        # ── Feedback on published articles ────────────────────────
        pub_ids = [
            a.id for a in
            Article.query.filter_by(
                author_id=uid, status=ArticleStatus.PUBLISHED
            ).with_entities(Article.id).all()
        ]

        total_feedback = 0
        helpful_count  = 0
        avg_rating     = None

        if pub_ids:
            total_feedback = ArticleFeedback.query.filter(
                ArticleFeedback.article_id.in_(pub_ids)
            ).count()
            helpful_count = ArticleFeedback.query.filter(
                ArticleFeedback.article_id.in_(pub_ids),
                ArticleFeedback.is_helpful == True,  # noqa: E712
            ).count()
            avg_raw = db.session.query(
                func.avg(ArticleFeedback.rating)
            ).filter(
                ArticleFeedback.article_id.in_(pub_ids),
                ArticleFeedback.rating.isnot(None),
            ).scalar()
            avg_rating = round(float(avg_raw), 2) if avg_raw else None

        helpful_pct = (
            round((helpful_count / total_feedback) * 100, 1)
            if total_feedback else 0.0
        )

        # ── Action items (need editor attention) ──────────────────
        STALE_DRAFT_DAYS = 7
        draft_cutoff = now - timedelta(days=STALE_DRAFT_DAYS)

        # Changes requested (high priority)
        changes_articles = (
            Article.query
            .filter_by(author_id=uid, status=ArticleStatus.CHANGES_REQUESTED)
            .order_by(Article.updated_at.desc())
            .limit(10)
            .all()
        )
        # Rejected (medium priority)
        rejected_articles = (
            Article.query
            .filter_by(author_id=uid, status=ArticleStatus.REJECTED)
            .order_by(Article.updated_at.desc())
            .limit(5)
            .all()
        )
        # Stale drafts – drafts not touched in 7+ days (low priority)
        stale_drafts = (
            Article.query
            .filter(
                Article.author_id == uid,
                Article.status == ArticleStatus.DRAFT,
                Article.updated_at < draft_cutoff,
            )
            .order_by(Article.updated_at.desc())
            .limit(5)
            .all()
        )

        action_items = []
        for a in changes_articles:
            action_items.append({
                "id":             str(a.id),
                "title":          a.title,
                "slug":           a.slug,
                "status":         "changes_requested",
                "article_type":   a.article_type.value if hasattr(a.article_type, "value") else str(a.article_type),
                "updated_at":     a.updated_at.isoformat() if a.updated_at else None,
                "rejection_note": a.rejection_note,
                "priority":       "high",
            })
        for a in rejected_articles:
            action_items.append({
                "id":             str(a.id),
                "title":          a.title,
                "slug":           a.slug,
                "status":         "rejected",
                "article_type":   a.article_type.value if hasattr(a.article_type, "value") else str(a.article_type),
                "updated_at":     a.updated_at.isoformat() if a.updated_at else None,
                "rejection_note": a.rejection_note,
                "priority":       "medium",
            })
        for a in stale_drafts:
            action_items.append({
                "id":             str(a.id),
                "title":          a.title,
                "slug":           a.slug,
                "status":         "draft",
                "article_type":   a.article_type.value if hasattr(a.article_type, "value") else str(a.article_type),
                "updated_at":     a.updated_at.isoformat() if a.updated_at else None,
                "rejection_note": None,
                "priority":       "low",
            })
        action_items = action_items[:10]

        # ── Content pipeline ──────────────────────────────────────
        pipeline_order = [
            "draft", "pending_review", "changes_requested",
            "published", "rejected", "archived",
        ]
        pipeline = [
            {"status": s, "count": counts_map.get(s, 0)}
            for s in pipeline_order
        ]

        # ── Recent activity ───────────────────────────────────────
        recent_articles = (
            Article.query
            .filter(Article.author_id == uid)
            .order_by(Article.updated_at.desc())
            .limit(10)
            .all()
        )

        status_to_activity = {
            "published":         "published",
            "changes_requested": "changes_requested",
            "rejected":          "rejected",
            "pending_review":    "submitted",
            "draft":             "created",
            "archived":          "archived",
        }

        recent_activity = []
        for a in recent_articles:
            s_val = a.status.value if hasattr(a.status, "value") else str(a.status)
            recent_activity.append({
                "type":          status_to_activity.get(s_val, "created"),
                "article_title": a.title,
                "article_slug":  a.slug,
                "timestamp":     a.updated_at.isoformat() if a.updated_at else None,
                "detail":        a.rejection_note if s_val in ("rejected", "changes_requested") else None,
            })

        # ── Publishing trend (last 6 months) ──────────────────────
        trend_cutoff = now - timedelta(days=180)
        trend_articles = (
            Article.query
            .filter(
                Article.author_id == uid,
                Article.created_at >= trend_cutoff,
            )
            .with_entities(Article.status, Article.created_at)
            .all()
        )

        trend_bucket: dict[str, dict] = {}
        for status, created_at in trend_articles:
            if created_at is None:
                continue
            key = created_at.strftime("%Y-%m")
            if key not in trend_bucket:
                trend_bucket[key] = {"month": key, "published": 0, "submitted": 0}
            s_val = status.value if hasattr(status, "value") else str(status)
            if s_val == "published":
                trend_bucket[key]["published"] += 1
            elif s_val == "pending_review":
                trend_bucket[key]["submitted"] += 1

        publishing_trend = sorted(trend_bucket.values(), key=lambda x: x["month"])

        return {
            "editor": {
                "id":        str(editor.id),
                "full_name": editor.full_name,
                "email":     editor.email,
                "role":      editor.role.value,
            },
            "metrics": {
                "total_articles":     total_articles,
                "published":          counts_map.get("published", 0),
                "pending_review":     counts_map.get("pending_review", 0),
                "changes_requested":  counts_map.get("changes_requested", 0),
                "drafts":             counts_map.get("draft", 0),
                "rejected":           counts_map.get("rejected", 0),
            },
            "feedback": {
                "total_feedback": total_feedback,
                "helpful_count":  helpful_count,
                "helpful_pct":    helpful_pct,
                "avg_rating":     avg_rating,
            },
            "action_items":     action_items,
            "pipeline":         pipeline,
            "recent_activity":  recent_activity,
            "publishing_trend": publishing_trend,
        }
