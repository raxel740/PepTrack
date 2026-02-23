"""
Test suite for Apple Sign-In, AnimatedCard components, and related features
Session: Apple Sign-In + Micro-interactions + Syringe preference fix
"""
import pytest
import requests
import os

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', 'https://dose-tracker-staging-1.preview.emergentagent.com')

class TestHealthCheck:
    """Basic API health check"""
    
    def test_health_endpoint(self):
        """Test that health endpoint returns healthy status"""
        response = requests.get(f"{BASE_URL}/api/health")
        assert response.status_code == 200
        data = response.json()
        assert data.get("status") == "healthy"
        assert data.get("database") == "connected"
        print("✓ Health check passed - API is healthy")


class TestAppleAuthEndpoint:
    """Tests for POST /api/auth/apple endpoint"""
    
    def test_apple_auth_with_invalid_token(self):
        """Apple auth should reject invalid tokens with 401"""
        response = requests.post(
            f"{BASE_URL}/api/auth/apple",
            json={"id_token": "invalid_token_here"}
        )
        # Should return 401 for invalid token
        assert response.status_code == 401
        data = response.json()
        assert "detail" in data
        print(f"✓ Apple auth correctly rejected invalid token: {data.get('detail')}")
    
    def test_apple_auth_with_empty_token(self):
        """Apple auth should reject empty tokens"""
        response = requests.post(
            f"{BASE_URL}/api/auth/apple",
            json={"id_token": ""}
        )
        # Should return 401 or 422 for empty token
        assert response.status_code in [401, 422]
        print(f"✓ Apple auth correctly rejected empty token, status: {response.status_code}")
    
    def test_apple_auth_with_display_name(self):
        """Apple auth should accept optional display_name parameter"""
        response = requests.post(
            f"{BASE_URL}/api/auth/apple",
            json={"id_token": "test_invalid_token", "display_name": "Test User"}
        )
        # Should still return 401 (invalid token) but accept the request format
        assert response.status_code == 401
        print("✓ Apple auth accepts display_name parameter in request")
    
    def test_apple_auth_missing_token(self):
        """Apple auth should return 422 for missing id_token"""
        response = requests.post(
            f"{BASE_URL}/api/auth/apple",
            json={}
        )
        assert response.status_code == 422
        print("✓ Apple auth correctly validates required id_token field")


class TestEmailPasswordLogin:
    """Test email/password login still works"""
    
    def test_login_valid_credentials(self):
        """Test login with testuser/password123"""
        response = requests.post(
            f"{BASE_URL}/api/auth/login",
            json={"email": "testuser@test.com", "password": "password123"}
        )
        assert response.status_code == 200
        data = response.json()
        assert "access_token" in data
        assert "user" in data
        assert data["user"]["email"] == "testuser@test.com"
        print(f"✓ Email/password login works - user: {data['user']['display_name']}")
        return data["access_token"]
    
    def test_login_invalid_credentials(self):
        """Test login with wrong password"""
        response = requests.post(
            f"{BASE_URL}/api/auth/login",
            json={"email": "testuser@test.com", "password": "wrongpassword"}
        )
        assert response.status_code == 401
        print("✓ Login correctly rejects invalid password")
    
    def test_login_nonexistent_user(self):
        """Test login with non-existent user"""
        response = requests.post(
            f"{BASE_URL}/api/auth/login",
            json={"email": "nonexistent@test.com", "password": "password123"}
        )
        assert response.status_code == 401
        print("✓ Login correctly rejects non-existent user")


class TestAuthenticatedEndpoints:
    """Test endpoints that require authentication"""
    
    @pytest.fixture
    def auth_token(self):
        """Get authentication token"""
        response = requests.post(
            f"{BASE_URL}/api/auth/login",
            json={"email": "testuser@test.com", "password": "password123"}
        )
        if response.status_code == 200:
            return response.json()["access_token"]
        pytest.skip("Could not authenticate - skipping authenticated tests")
    
    def test_get_me(self, auth_token):
        """Test GET /api/auth/me returns user profile"""
        headers = {"Authorization": f"Bearer {auth_token}"}
        response = requests.get(f"{BASE_URL}/api/auth/me", headers=headers)
        assert response.status_code == 200
        data = response.json()
        assert "id" in data
        assert "email" in data
        assert "display_name" in data
        # Verify all expected profile fields exist
        assert "current_streak" in data
        assert "longest_streak" in data
        assert "total_doses_logged" in data
        print(f"✓ GET /api/auth/me works - streak: {data['current_streak']}")
    
    def test_get_dashboard(self, auth_token):
        """Test GET /api/dashboard returns dashboard data"""
        headers = {"Authorization": f"Bearer {auth_token}"}
        response = requests.get(f"{BASE_URL}/api/dashboard", headers=headers)
        assert response.status_code == 200
        data = response.json()
        assert "user" in data
        assert "scheduled_today" in data
        assert "completed_today" in data
        assert "motivations_this_week" in data
        print(f"✓ Dashboard API works - {data['completed_today']}/{data['total_today']} doses today")
    
    def test_get_protocols(self, auth_token):
        """Test GET /api/protocols returns user protocols"""
        headers = {"Authorization": f"Bearer {auth_token}"}
        response = requests.get(f"{BASE_URL}/api/protocols", headers=headers)
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
        print(f"✓ Protocols API works - found {len(data)} protocols")
    
    def test_get_friends(self, auth_token):
        """Test GET /api/friends returns friends list"""
        headers = {"Authorization": f"Bearer {auth_token}"}
        response = requests.get(f"{BASE_URL}/api/friends", headers=headers)
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
        print(f"✓ Friends API works - found {len(data)} friends")
    
    def test_get_motivations_received(self, auth_token):
        """Test GET /api/motivations/received returns motivations"""
        headers = {"Authorization": f"Bearer {auth_token}"}
        response = requests.get(f"{BASE_URL}/api/motivations/received", headers=headers)
        assert response.status_code == 200
        data = response.json()
        assert "count_this_week" in data
        assert "motivations" in data
        print(f"✓ Motivations API works - {data['count_this_week']} motivations this week")


class TestPeptidesAPI:
    """Test peptides database API"""
    
    def test_get_all_peptides(self):
        """Test GET /api/peptides returns peptides list"""
        response = requests.get(f"{BASE_URL}/api/peptides")
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
        assert len(data) > 0  # Should have seeded peptides
        # Verify peptide structure
        peptide = data[0]
        assert "id" in peptide
        assert "name" in peptide
        assert "category" in peptide
        assert "common_dose_range" in peptide
        print(f"✓ Peptides API works - found {len(data)} peptides")
    
    def test_search_peptides(self):
        """Test peptide search functionality"""
        response = requests.get(f"{BASE_URL}/api/peptides/search/BPC")
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
        print(f"✓ Peptide search works - found {len(data)} results for 'BPC'")


class TestGoogleAuthEndpoint:
    """Test Google OAuth endpoint still works"""
    
    def test_google_auth_invalid_session(self):
        """Google auth should reject invalid session_id"""
        response = requests.post(
            f"{BASE_URL}/api/auth/google",
            json={"session_id": "invalid_session_123"}
        )
        assert response.status_code == 401
        data = response.json()
        assert "Invalid session" in data.get("detail", "")
        print("✓ Google auth correctly rejects invalid session_id")
    
    def test_google_auth_missing_session(self):
        """Google auth should return 422 for missing session_id"""
        response = requests.post(
            f"{BASE_URL}/api/auth/google",
            json={}
        )
        assert response.status_code == 422
        print("✓ Google auth correctly validates required session_id field")


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
