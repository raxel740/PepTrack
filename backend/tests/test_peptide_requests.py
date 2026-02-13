"""
Test suite for peptide request endpoints - duplicate prevention and identity hiding
Tests:
- POST /api/peptide-requests should reject peptides that already exist in DB (case-insensitive)
- POST /api/peptide-requests should reject peptides that have pending requests (case-insensitive)
- GET /api/peptide-requests/all should NOT return user_id or user_name fields
"""

import pytest
import requests
import os
import uuid

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', '').rstrip('/')


@pytest.fixture(scope="module")
def api_client():
    """Shared requests session"""
    session = requests.Session()
    session.headers.update({"Content-Type": "application/json"})
    return session


@pytest.fixture(scope="module")
def auth_token(api_client):
    """Get authentication token for test user"""
    response = api_client.post(f"{BASE_URL}/api/auth/login", json={
        "email": "testuser@test.com",
        "password": "password123"
    })
    if response.status_code == 200:
        return response.json().get("access_token")
    pytest.skip("Authentication failed - skipping authenticated tests")


@pytest.fixture(scope="module")
def authenticated_client(api_client, auth_token):
    """Session with auth header"""
    api_client.headers.update({"Authorization": f"Bearer {auth_token}"})
    return api_client


@pytest.fixture(scope="module")
def second_user_token(api_client):
    """Create and authenticate a second test user for identity hiding tests"""
    unique_id = str(uuid.uuid4())[:8]
    email = f"testuser2_{unique_id}@test.com"
    
    # Register new user
    register_response = api_client.post(f"{BASE_URL}/api/auth/register", json={
        "email": email,
        "password": "password123",
        "display_name": f"Test User 2 {unique_id}"
    })
    
    if register_response.status_code == 200:
        return register_response.json().get("access_token"), email
    elif register_response.status_code == 400 and "already registered" in register_response.text:
        # User exists, login instead
        login_response = api_client.post(f"{BASE_URL}/api/auth/login", json={
            "email": email,
            "password": "password123"
        })
        if login_response.status_code == 200:
            return login_response.json().get("access_token"), email
    
    pytest.skip("Could not create/login second test user")


class TestPeptideRequestDuplicatePrevention:
    """Tests for duplicate peptide request prevention"""
    
    def test_reject_existing_peptide_exact_case(self, authenticated_client):
        """POST /api/peptide-requests should reject a peptide that exists in DB"""
        # BPC-157 is a seeded peptide that exists in the database
        response = authenticated_client.post(f"{BASE_URL}/api/peptide-requests", json={
            "peptide_name": "BPC-157",
            "description": "Test duplicate",
            "category": "Healing"
        })
        
        # Should be rejected with 400
        assert response.status_code == 400, f"Expected 400, got {response.status_code}: {response.text}"
        
        # Verify error message mentions existing peptide
        data = response.json()
        assert "already exists" in data.get("detail", "").lower(), f"Error should mention 'already exists': {data}"
        print(f"✓ Rejected existing peptide (exact case): {data.get('detail')}")
    
    def test_reject_existing_peptide_case_insensitive(self, authenticated_client):
        """POST /api/peptide-requests should reject peptide that exists (case-insensitive)"""
        # Try lowercase version of an existing peptide
        response = authenticated_client.post(f"{BASE_URL}/api/peptide-requests", json={
            "peptide_name": "bpc-157",  # lowercase
            "description": "Test duplicate lowercase",
            "category": "Healing"
        })
        
        assert response.status_code == 400, f"Expected 400 for lowercase match, got {response.status_code}: {response.text}"
        data = response.json()
        assert "already exists" in data.get("detail", "").lower()
        print(f"✓ Rejected existing peptide (lowercase): {data.get('detail')}")
    
    def test_reject_existing_peptide_mixed_case(self, authenticated_client):
        """POST /api/peptide-requests should reject peptide (mixed case)"""
        response = authenticated_client.post(f"{BASE_URL}/api/peptide-requests", json={
            "peptide_name": "Bpc-157",  # mixed case
            "description": "Test duplicate mixed case",
            "category": "Healing"
        })
        
        assert response.status_code == 400, f"Expected 400 for mixed case match, got {response.status_code}: {response.text}"
        data = response.json()
        assert "already exists" in data.get("detail", "").lower()
        print(f"✓ Rejected existing peptide (mixed case): {data.get('detail')}")
    
    def test_reject_existing_peptide_uppercase(self, authenticated_client):
        """POST /api/peptide-requests should reject peptide (uppercase)"""
        response = authenticated_client.post(f"{BASE_URL}/api/peptide-requests", json={
            "peptide_name": "BPC-157",  # uppercase
            "description": "Test duplicate uppercase",
            "category": "Healing"
        })
        
        assert response.status_code == 400, f"Expected 400 for uppercase match, got {response.status_code}: {response.text}"
        print(f"✓ Rejected existing peptide (uppercase)")


class TestPeptideRequestPendingDuplicatePrevention:
    """Tests for rejecting peptides that have pending requests"""
    
    def test_create_and_reject_pending_duplicate(self, authenticated_client, second_user_token):
        """POST /api/peptide-requests should reject peptide that has pending request"""
        # Generate unique peptide name for this test
        unique_name = f"TEST_NewPeptide_{uuid.uuid4().hex[:8]}"
        
        # First user creates a request
        response1 = authenticated_client.post(f"{BASE_URL}/api/peptide-requests", json={
            "peptide_name": unique_name,
            "description": "First request for new peptide",
            "category": "Healing"
        })
        
        assert response1.status_code == 200, f"First request should succeed: {response1.text}"
        print(f"✓ First request created for: {unique_name}")
        
        # Second user tries to create the same request
        second_token, _ = second_user_token
        headers = {
            "Content-Type": "application/json",
            "Authorization": f"Bearer {second_token}"
        }
        response2 = requests.post(f"{BASE_URL}/api/peptide-requests", 
            json={
                "peptide_name": unique_name,  # same name
                "description": "Duplicate pending request",
                "category": "Healing"
            },
            headers=headers
        )
        
        assert response2.status_code == 400, f"Expected 400 for pending duplicate, got {response2.status_code}: {response2.text}"
        data = response2.json()
        assert "pending" in data.get("detail", "").lower(), f"Error should mention 'pending': {data}"
        print(f"✓ Rejected duplicate pending request: {data.get('detail')}")
    
    def test_reject_pending_duplicate_case_insensitive(self, authenticated_client, second_user_token):
        """POST /api/peptide-requests should reject pending request (case-insensitive)"""
        unique_name = f"TEST_CasePeptide_{uuid.uuid4().hex[:8]}"
        
        # Create initial request with original case
        response1 = authenticated_client.post(f"{BASE_URL}/api/peptide-requests", json={
            "peptide_name": unique_name,
            "description": "Initial request",
            "category": "Metabolic"
        })
        assert response1.status_code == 200, f"Initial request failed: {response1.text}"
        print(f"✓ Initial request created for: {unique_name}")
        
        # Try with lowercase
        second_token, _ = second_user_token
        headers = {"Content-Type": "application/json", "Authorization": f"Bearer {second_token}"}
        
        response2 = requests.post(f"{BASE_URL}/api/peptide-requests",
            json={
                "peptide_name": unique_name.lower(),  # lowercase version
                "description": "Lowercase duplicate",
                "category": "Metabolic"
            },
            headers=headers
        )
        
        assert response2.status_code == 400, f"Expected 400 for lowercase pending, got {response2.status_code}: {response2.text}"
        data = response2.json()
        assert "pending" in data.get("detail", "").lower()
        print(f"✓ Rejected lowercase pending duplicate: {data.get('detail')}")
        
        # Try with uppercase
        response3 = requests.post(f"{BASE_URL}/api/peptide-requests",
            json={
                "peptide_name": unique_name.upper(),  # uppercase version
                "description": "Uppercase duplicate",
                "category": "Metabolic"
            },
            headers=headers
        )
        
        assert response3.status_code == 400, f"Expected 400 for uppercase pending, got {response3.status_code}: {response3.text}"
        print(f"✓ Rejected uppercase pending duplicate")


class TestPeptideRequestIdentityHiding:
    """Tests for hiding requestor identity in community view"""
    
    def test_all_requests_no_user_id(self, authenticated_client):
        """GET /api/peptide-requests/all should NOT return user_id field"""
        response = authenticated_client.get(f"{BASE_URL}/api/peptide-requests/all")
        
        assert response.status_code == 200, f"Failed to get all requests: {response.text}"
        data = response.json()
        
        # Should be a list
        assert isinstance(data, list), f"Expected list, got {type(data)}"
        print(f"✓ Got {len(data)} pending requests")
        
        # Check each request doesn't have user_id
        for request in data:
            assert "user_id" not in request, f"user_id should NOT be in response: {request.keys()}"
        
        print(f"✓ No user_id field in any of the {len(data)} requests")
    
    def test_all_requests_no_user_name(self, authenticated_client):
        """GET /api/peptide-requests/all should NOT return user_name field"""
        response = authenticated_client.get(f"{BASE_URL}/api/peptide-requests/all")
        
        assert response.status_code == 200
        data = response.json()
        
        for request in data:
            assert "user_name" not in request, f"user_name should NOT be in response: {request.keys()}"
        
        print(f"✓ No user_name field in any request")
    
    def test_all_requests_has_required_fields(self, authenticated_client):
        """GET /api/peptide-requests/all should have peptide info but no identity"""
        response = authenticated_client.get(f"{BASE_URL}/api/peptide-requests/all")
        
        assert response.status_code == 200
        data = response.json()
        
        if len(data) > 0:
            request = data[0]
            
            # Should have these fields
            required_fields = ["id", "peptide_name", "status"]
            for field in required_fields:
                assert field in request, f"Missing required field '{field}': {request.keys()}"
            
            # Optional but allowed fields
            allowed_fields = ["id", "peptide_name", "description", "common_dose_range", 
                           "category", "notes", "status", "created_at", "upvotes"]
            
            # Should NOT have these fields
            forbidden_fields = ["user_id", "user_name"]
            for field in forbidden_fields:
                assert field not in request, f"Field '{field}' should NOT be present"
            
            print(f"✓ Request has valid fields: {list(request.keys())}")
            print(f"✓ No identity fields (user_id, user_name) present")
    
    def test_my_requests_still_shows_own_identity(self, authenticated_client):
        """GET /api/peptide-requests should show user's own requests with identity"""
        response = authenticated_client.get(f"{BASE_URL}/api/peptide-requests")
        
        assert response.status_code == 200
        data = response.json()
        
        # Should have my_requests and total_pending
        assert "my_requests" in data, f"Missing 'my_requests' key: {data.keys()}"
        assert "total_pending" in data
        
        print(f"✓ My requests endpoint returns correct structure with {len(data['my_requests'])} requests")


class TestPeptideRequestUpvote:
    """Tests for upvote functionality (supplementary)"""
    
    def test_upvote_existing_request(self, authenticated_client):
        """POST /api/peptide-requests/{id}/upvote should work"""
        # First get pending requests
        all_response = authenticated_client.get(f"{BASE_URL}/api/peptide-requests/all")
        assert all_response.status_code == 200
        requests_list = all_response.json()
        
        if len(requests_list) == 0:
            pytest.skip("No pending requests to upvote")
        
        request_id = requests_list[0]["id"]
        
        # Upvote the request
        response = authenticated_client.post(f"{BASE_URL}/api/peptide-requests/{request_id}/upvote")
        assert response.status_code == 200, f"Upvote failed: {response.text}"
        
        data = response.json()
        assert "upvote_count" in data
        assert "user_upvoted" in data
        
        print(f"✓ Upvoted request {request_id[:8]}..., count: {data['upvote_count']}, user_upvoted: {data['user_upvoted']}")


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
