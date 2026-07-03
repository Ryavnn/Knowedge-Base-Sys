def test_query_chatbot_placeholder(client):
    """Test that query chatbot returns a 501 Not Implemented response."""
    response = client.post("/api/v1/chat/query", json={
        "query": "How do I onboard a new hire?"
    })
    assert response.status_code == 501
    assert response.get_json() == {"message": "Not implemented yet"}

def test_get_chat_history_placeholder(client):
    """Test that get chat history returns a 501 Not Implemented response."""
    session_id = "test-session-uuid"
    response = client.get(f"/api/v1/chat/history/{session_id}")
    assert response.status_code == 501
    assert response.get_json() == {"message": "Not implemented yet"}
