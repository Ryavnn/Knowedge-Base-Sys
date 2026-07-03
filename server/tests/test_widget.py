def test_widget_chat_placeholder(client):
    """Test that widget chat returns a 501 Not Implemented response."""
    response = client.post("/api/v1/widget/chat", json={
        "query": "How do I request PTO?"
    })
    assert response.status_code == 501
    assert response.get_json() == {"message": "Not implemented yet"}

def test_widget_feedback_placeholder(client):
    """Test that widget feedback returns a 501 Not Implemented response."""
    response = client.post("/api/v1/widget/feedback", json={
        "session_id": "session-uuid",
        "message_index": 1,
        "helpful": True
    })
    assert response.status_code == 501
    assert response.get_json() == {"message": "Not implemented yet"}

def test_widget_article_placeholder(client):
    """Test that widget fetch article returns a 501 Not Implemented response."""
    response = client.get("/api/v1/widget/articles/onboarding-sop")
    assert response.status_code == 501
    assert response.get_json() == {"message": "Not implemented yet"}
