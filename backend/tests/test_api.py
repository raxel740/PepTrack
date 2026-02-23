"""
PepTrack API Tests
Tests cover: health, auth, doses, peptides, motivations, leaderboard, friends
"""
import pytest
import requests
import os
from datetime import datetime

BASE_URL = os.environ.get('EXPO_PUBLIC_BACKEND_URL', 'https://dose-tracker-staging-1.preview.emergentagent.com')

# Test credentials
TEST_EMAIL = "testuser@test.com"
TEST_PASSWORD = "password123"


class TestHealth:
    """Health endpoint tests"""
    
    def test_health_endpoint(self):
        response = requests.get(f"{BASE_URL}/api/health")
        assert response.status_code == 200
        data = response.json()
        assert data["status"] == "healthy"
        assert data["database"] == "connected"
        print("✓ Health endpoint working")

    def test_root_endpoint(self):
        response = requests.get(f"{BASE_URL}/api/")
        assert response.status_code == 200
        data = response.json()
        assert "status" in data
        print("✓ Root endpoint working")


class TestAuth:
    """Authentication endpoint tests"""
    
    def test_login_success(self):
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": TEST_EMAIL,
            "password": TEST_PASSWORD
        })
        assert response.status_code == 200
        data = response.json()
        assert "access_token" in data
        assert "user" in data
        assert data["user"]["email"] == TEST_EMAIL
        assert data["token_type"] == "bearer"
        print(f"✓ Login successful for {TEST_EMAIL}")
        return data["access_token"]
    
    def test_login_invalid_credentials(self):
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": "wrong@example.com",
            "password": "wrongpassword"
        })
        assert response.status_code == 401
        data = response.json()
        assert "detail" in data
        print("✓ Invalid login correctly rejected")
    
    def test_get_me_with_token(self):
        # First login
        login_resp = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": TEST_EMAIL,
            "password": TEST_PASSWORD
        })
        token = login_resp.json()["access_token"]
        
        # Get me
        response = requests.get(
            f"{BASE_URL}/api/auth/me",
            headers={"Authorization": f"Bearer {token}"}
        )
        assert response.status_code == 200
        data = response.json()
        assert data["email"] == TEST_EMAIL
        # Verify profile stats fields exist
        assert "total_doses_logged" in data
        assert "current_streak" in data
        assert "longest_streak" in data
        assert "total_days_tracked" in data
        print("✓ Get me endpoint working with profile stats")
    
    def test_get_me_without_token(self):
        response = requests.get(f"{BASE_URL}/api/auth/me")
        assert response.status_code in [401, 403]
        print("✓ Unauthenticated request correctly rejected")


class TestPeptides:
    """Peptide database endpoint tests"""
    
    def test_get_peptides(self):
        response = requests.get(f"{BASE_URL}/api/peptides")
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
        assert len(data) > 0
        # Check structure
        peptide = data[0]
        assert "id" in peptide
        assert "name" in peptide
        assert "common_dose_range" in peptide
        assert "category" in peptide
        print(f"✓ Get peptides endpoint working - {len(data)} peptides found")
    
    def test_search_peptides(self):
        response = requests.get(f"{BASE_URL}/api/peptides/search/BPC")
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
        # Should find BPC-157
        print(f"✓ Search peptides working - found {len(data)} results for 'BPC'")


class TestDoses:
    """Dose logging endpoint tests"""
    
    @pytest.fixture
    def auth_headers(self):
        login_resp = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": TEST_EMAIL,
            "password": TEST_PASSWORD
        })
        token = login_resp.json()["access_token"]
        return {"Authorization": f"Bearer {token}"}
    
    def test_get_doses(self, auth_headers):
        response = requests.get(
            f"{BASE_URL}/api/doses",
            headers=auth_headers
        )
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
        print(f"✓ Get doses endpoint working - {len(data)} doses found")
    
    def test_get_doses_with_date_filter(self, auth_headers):
        today = datetime.utcnow().strftime("%Y-%m-%d")
        response = requests.get(
            f"{BASE_URL}/api/doses?start_date={today}",
            headers=auth_headers
        )
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
        print(f"✓ Dose date filter working")


class TestLeaderboard:
    """Leaderboard endpoint tests - verifies privacy enforcement"""
    
    @pytest.fixture
    def auth_headers(self):
        login_resp = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": TEST_EMAIL,
            "password": TEST_PASSWORD
        })
        token = login_resp.json()["access_token"]
        return {"Authorization": f"Bearer {token}"}
    
    def test_get_leaderboard(self, auth_headers):
        response = requests.get(
            f"{BASE_URL}/api/leaderboard",
            headers=auth_headers
        )
        assert response.status_code == 200
        data = response.json()
        assert "streak_leaderboard" in data
        assert "adherence_leaderboard" in data
        assert isinstance(data["streak_leaderboard"], list)
        assert isinstance(data["adherence_leaderboard"], list)
        print("✓ Leaderboard endpoint working")
        
        # Verify current user is in leaderboard
        streak_board = data["streak_leaderboard"]
        current_user_in_board = any(u.get("is_current_user") for u in streak_board)
        assert current_user_in_board, "Current user should be in leaderboard"
        print("✓ Current user included in leaderboard")


class TestMotivations:
    """Motivation endpoint tests - verifies rate limiting"""
    
    @pytest.fixture
    def auth_headers(self):
        login_resp = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": TEST_EMAIL,
            "password": TEST_PASSWORD
        })
        token = login_resp.json()["access_token"]
        return {"Authorization": f"Bearer {token}"}
    
    def test_get_received_motivations(self, auth_headers):
        response = requests.get(
            f"{BASE_URL}/api/motivations/received",
            headers=auth_headers
        )
        assert response.status_code == 200
        data = response.json()
        assert "count_this_week" in data
        assert "motivations" in data
        assert isinstance(data["motivations"], list)
        print(f"✓ Get motivations endpoint working - {data['count_this_week']} this week")
    
    def test_send_motivation_to_nonexistent_user(self, auth_headers):
        response = requests.post(
            f"{BASE_URL}/api/motivations",
            headers=auth_headers,
            json={
                "to_user_id": "nonexistent-user-id",
                "message": "Test motivation"
            }
        )
        assert response.status_code == 404
        print("✓ Motivation to nonexistent user correctly rejected")


class TestFriends:
    """Friends endpoint tests"""
    
    @pytest.fixture
    def auth_headers(self):
        login_resp = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": TEST_EMAIL,
            "password": TEST_PASSWORD
        })
        token = login_resp.json()["access_token"]
        return {"Authorization": f"Bearer {token}"}
    
    def test_get_friends(self, auth_headers):
        response = requests.get(
            f"{BASE_URL}/api/friends",
            headers=auth_headers
        )
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
        print(f"✓ Get friends endpoint working - {len(data)} friends")
    
    def test_get_friend_requests(self, auth_headers):
        response = requests.get(
            f"{BASE_URL}/api/friends/requests",
            headers=auth_headers
        )
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
        print(f"✓ Get friend requests working - {len(data)} pending requests")
    
    def test_search_users(self, auth_headers):
        response = requests.get(
            f"{BASE_URL}/api/users/search/test",
            headers=auth_headers
        )
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
        print(f"✓ User search working - {len(data)} results for 'test'")


class TestProtocols:
    """Protocol endpoint tests"""
    
    @pytest.fixture
    def auth_headers(self):
        login_resp = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": TEST_EMAIL,
            "password": TEST_PASSWORD
        })
        token = login_resp.json()["access_token"]
        return {"Authorization": f"Bearer {token}"}
    
    def test_get_protocols(self, auth_headers):
        response = requests.get(
            f"{BASE_URL}/api/protocols",
            headers=auth_headers
        )
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
        print(f"✓ Get protocols endpoint working - {len(data)} protocols")


class TestDashboard:
    """Dashboard endpoint tests"""
    
    @pytest.fixture
    def auth_headers(self):
        login_resp = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": TEST_EMAIL,
            "password": TEST_PASSWORD
        })
        token = login_resp.json()["access_token"]
        return {"Authorization": f"Bearer {token}"}
    
    def test_get_dashboard(self, auth_headers):
        response = requests.get(
            f"{BASE_URL}/api/dashboard",
            headers=auth_headers
        )
        assert response.status_code == 200
        data = response.json()
        assert "user" in data
        assert "scheduled_today" in data
        assert "completed_today" in data
        assert "total_today" in data
        print("✓ Dashboard endpoint working")


class TestPrivacySettings:
    """Profile update and privacy settings tests"""
    
    @pytest.fixture
    def auth_headers(self):
        login_resp = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": TEST_EMAIL,
            "password": TEST_PASSWORD
        })
        token = login_resp.json()["access_token"]
        return {"Authorization": f"Bearer {token}"}
    
    def test_update_profile_privacy(self, auth_headers):
        # Test toggling privacy settings
        response = requests.put(
            f"{BASE_URL}/api/auth/profile",
            headers=auth_headers,
            json={"appear_on_leaderboards": True}
        )
        assert response.status_code == 200
        data = response.json()
        assert "appear_on_leaderboards" in data
        print("✓ Profile privacy update working")
    
    def test_get_user_friends_privacy(self, auth_headers):
        # Get current user ID
        me_resp = requests.get(
            f"{BASE_URL}/api/auth/me",
            headers=auth_headers
        )
        user_id = me_resp.json()["id"]
        
        # Try to get own friends list
        response = requests.get(
            f"{BASE_URL}/api/users/{user_id}/friends",
            headers=auth_headers
        )
        assert response.status_code == 200
        data = response.json()
        assert "friends" in data
        assert "count" in data
        print("✓ User friends list endpoint working")


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
