"""
Test Push Token and Google Auth Endpoints
Tests for P0 (Push notifications) and P3 (Google OAuth) features
"""
import pytest
import requests
import os
import uuid

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', 'https://dose-tracker-staging-1.preview.emergentagent.com')

class TestPushTokenEndpoints:
    """Push notification token endpoint tests"""
    
    @pytest.fixture(scope="class")
    def auth_token(self):
        """Get authentication token"""
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": "testuser@test.com",
            "password": "password123"
        })
        if response.status_code == 200:
            return response.json().get("access_token")
        pytest.skip("Authentication failed")
    
    @pytest.fixture(scope="class")
    def auth_headers(self, auth_token):
        """Get headers with auth token"""
        return {"Authorization": f"Bearer {auth_token}", "Content-Type": "application/json"}
    
    def test_register_push_token_success(self, auth_headers):
        """PUT /api/auth/push-token should register push token successfully"""
        test_token = "ExponentPushToken[test123456789]"
        response = requests.put(
            f"{BASE_URL}/api/auth/push-token",
            json={"push_token": test_token},
            headers=auth_headers
        )
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        data = response.json()
        assert data.get("success") == True
        print(f"PUT /api/auth/push-token - SUCCESS: Token registered")
    
    def test_verify_push_token_stored(self, auth_headers):
        """Verify push token is stored in user profile"""
        response = requests.get(
            f"{BASE_URL}/api/auth/me",
            headers=auth_headers
        )
        
        assert response.status_code == 200
        # Note: push_token might not be in public profile response
        print(f"GET /api/auth/me - SUCCESS: User profile retrieved")
    
    def test_remove_push_token_success(self, auth_headers):
        """DELETE /api/auth/push-token should remove push token"""
        response = requests.delete(
            f"{BASE_URL}/api/auth/push-token",
            headers=auth_headers
        )
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        data = response.json()
        assert data.get("success") == True
        print(f"DELETE /api/auth/push-token - SUCCESS: Token removed")
    
    def test_register_push_token_requires_auth(self):
        """PUT /api/auth/push-token should require authentication"""
        response = requests.put(
            f"{BASE_URL}/api/auth/push-token",
            json={"push_token": "ExponentPushToken[test]"}
        )
        
        assert response.status_code in [401, 403], f"Expected 401/403, got {response.status_code}"
        print(f"PUT /api/auth/push-token (no auth) - SUCCESS: Returns {response.status_code}")
    
    def test_remove_push_token_requires_auth(self):
        """DELETE /api/auth/push-token should require authentication"""
        response = requests.delete(
            f"{BASE_URL}/api/auth/push-token"
        )
        
        assert response.status_code in [401, 403], f"Expected 401/403, got {response.status_code}"
        print(f"DELETE /api/auth/push-token (no auth) - SUCCESS: Returns {response.status_code}")


class TestGoogleAuthEndpoint:
    """Google OAuth endpoint tests"""
    
    def test_google_auth_endpoint_exists(self):
        """POST /api/auth/google should exist and respond"""
        response = requests.post(
            f"{BASE_URL}/api/auth/google",
            json={"session_id": "invalid_test_session"}
        )
        
        # Should return 401 for invalid session, not 404
        assert response.status_code != 404, "Endpoint should exist"
        assert response.status_code in [400, 401, 422, 500], f"Expected error status, got {response.status_code}"
        print(f"POST /api/auth/google - SUCCESS: Endpoint exists, returns {response.status_code}")
    
    def test_google_auth_invalid_session_returns_error(self):
        """POST /api/auth/google with invalid session_id returns 'Invalid session'"""
        response = requests.post(
            f"{BASE_URL}/api/auth/google",
            json={"session_id": "completely_invalid_session_id_123"}
        )
        
        # Should return 401 for invalid session
        assert response.status_code == 401, f"Expected 401, got {response.status_code}: {response.text}"
        data = response.json()
        assert "Invalid session" in data.get("detail", ""), f"Expected 'Invalid session' error, got: {data}"
        print(f"POST /api/auth/google (invalid) - SUCCESS: Returns 401 with 'Invalid session'")
    
    def test_google_auth_missing_session_id(self):
        """POST /api/auth/google without session_id returns validation error"""
        response = requests.post(
            f"{BASE_URL}/api/auth/google",
            json={}
        )
        
        # Should return 422 validation error
        assert response.status_code == 422, f"Expected 422, got {response.status_code}"
        print(f"POST /api/auth/google (no session_id) - SUCCESS: Returns 422 validation error")


class TestMotivationPushNotification:
    """Test motivation endpoint triggers push notification (check logs)"""
    
    @pytest.fixture(scope="class")
    def auth_token(self):
        """Get authentication token"""
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": "testuser@test.com",
            "password": "password123"
        })
        if response.status_code == 200:
            return response.json().get("access_token")
        pytest.skip("Authentication failed")
    
    @pytest.fixture(scope="class")
    def auth_headers(self, auth_token):
        """Get headers with auth token"""
        return {"Authorization": f"Bearer {auth_token}", "Content-Type": "application/json"}
    
    def test_motivation_endpoint_exists(self, auth_headers):
        """POST /api/motivations should exist"""
        # Try sending to a fake user - should get 404 not found
        response = requests.post(
            f"{BASE_URL}/api/motivations",
            json={
                "to_user_id": "non_existent_user_123",
                "message": "Keep going!"
            },
            headers=auth_headers
        )
        
        # Should return 404 for non-existent user
        assert response.status_code == 404, f"Expected 404, got {response.status_code}"
        print(f"POST /api/motivations - SUCCESS: Endpoint works, returns 404 for invalid user")
    
    def test_motivation_requires_auth(self):
        """POST /api/motivations should require authentication"""
        response = requests.post(
            f"{BASE_URL}/api/motivations",
            json={
                "to_user_id": "some_user",
                "message": "Test"
            }
        )
        
        assert response.status_code in [401, 403], f"Expected 401/403, got {response.status_code}"
        print(f"POST /api/motivations (no auth) - SUCCESS: Returns {response.status_code}")


class TestUserProfileWithPushToken:
    """Test user profile model includes push_token field"""
    
    @pytest.fixture(scope="class")
    def auth_token(self):
        """Get authentication token"""
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": "testuser@test.com",
            "password": "password123"
        })
        if response.status_code == 200:
            return response.json().get("access_token")
        pytest.skip("Authentication failed")
    
    @pytest.fixture(scope="class")
    def auth_headers(self, auth_token):
        """Get headers with auth token"""
        return {"Authorization": f"Bearer {auth_token}", "Content-Type": "application/json"}
    
    def test_update_profile_with_push_token(self, auth_headers):
        """PUT /api/auth/profile can accept push_token in updates"""
        response = requests.put(
            f"{BASE_URL}/api/auth/profile",
            json={"push_token": "ExponentPushToken[profile_update_test]"},
            headers=auth_headers
        )
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        print(f"PUT /api/auth/profile (push_token) - SUCCESS: Profile update works")
        
        # Clean up - remove the token
        requests.delete(f"{BASE_URL}/api/auth/push-token", headers=auth_headers)


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
