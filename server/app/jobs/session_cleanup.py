def cleanup_expired_sessions():
    """
    Hourly background job cleaning database records.
    - Queries for sessions where expires_at < current_timestamp.
    - Deletes expired sessions from database to keep the DB lean.
    - Commits transaction.
    """
    # Placeholder for database clean-up transaction
    pass
