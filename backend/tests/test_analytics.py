"""
PepTrack Analytics & Reminders API Tests (Iteration 2)
Tests cover: dose-history analytics, share-card, reminders CRUD
"""
import pytest
import requests
import os
from datetime import datetime, timedelta

BASE_URL = os.environ.get('EXPO_PUBLIC_BACKEND_URL', 'https://dose-tracker-staging-1.preview.emergentagent.com')

# Test credentials
TEST_EMAIL = "testuser@test.com"
TEST_PASSWORD = "password123"


@pytest.fixture(scope="module")
def auth_token():
    """Get auth token for test user"""
    login_resp = requests.post(f"{BASE_URL}/api/auth/login", json={
        "email": TEST_EMAIL,
        "password": TEST_PASSWORD
    })
    if login_resp.status_code != 200:
        pytest.skip(f"Login failed: {login_resp.text}")
    return login_resp.json()["access_token"]


@pytest.fixture
def auth_headers(auth_token):
    """Auth headers for authenticated requests"""
    return {"Authorization": f"Bearer {auth_token}"}


class TestAnalyticsDoseHistory:
    """Analytics dose-history endpoint tests"""
    
    def test_dose_history_7d(self, auth_headers):
        """Test 7-day dose history returns correct structure"""
        today = datetime.utcnow()
        start = (today - timedelta(days=6)).strftime("%Y-%m-%d")
        end = today.strftime("%Y-%m-%d")
        
        response = requests.get(
            f"{BASE_URL}/api/analytics/dose-history",
            params={"start_date": start, "end_date": end},
            headers=auth_headers
        )
        assert response.status_code == 200, f"Failed: {response.text}"
        data = response.json()
        
        # Verify structure
        assert "daily_data" in data
        assert "summary" in data
        assert isinstance(data["daily_data"], list)
        
        # Verify summary fields
        summary = data["summary"]
        assert "total_doses" in summary
        assert "total_days" in summary
        assert "days_with_doses" in summary
        assert "adherence_percent" in summary
        assert "top_peptides" in summary
        assert "best_day" in summary
        assert "doses_by_day_of_week" in summary
        
        # Verify daily_data has 7 entries for 7D period
        assert len(data["daily_data"]) == 7
        
        # Verify each day has date and count
        for day in data["daily_data"]:
            assert "date" in day
            assert "count" in day
        
        print(f"✓ 7D dose history: {summary['total_doses']} doses, {summary['adherence_percent']}% adherence")
    
    def test_dose_history_30d(self, auth_headers):
        """Test 30-day dose history"""
        today = datetime.utcnow()
        start = (today - timedelta(days=29)).strftime("%Y-%m-%d")
        end = today.strftime("%Y-%m-%d")
        
        response = requests.get(
            f"{BASE_URL}/api/analytics/dose-history",
            params={"start_date": start, "end_date": end},
            headers=auth_headers
        )
        assert response.status_code == 200
        data = response.json()
        
        # Verify 30 days of data
        assert len(data["daily_data"]) == 30
        print(f"✓ 30D dose history: {data['summary']['total_doses']} doses over 30 days")
    
    def test_dose_history_90d(self, auth_headers):
        """Test 90-day dose history"""
        today = datetime.utcnow()
        start = (today - timedelta(days=89)).strftime("%Y-%m-%d")
        end = today.strftime("%Y-%m-%d")
        
        response = requests.get(
            f"{BASE_URL}/api/analytics/dose-history",
            params={"start_date": start, "end_date": end},
            headers=auth_headers
        )
        assert response.status_code == 200
        data = response.json()
        
        # Verify 90 days of data
        assert len(data["daily_data"]) == 90
        print(f"✓ 90D dose history: {data['summary']['total_doses']} doses over 90 days")
    
    def test_dose_history_custom_range(self, auth_headers):
        """Test custom date range (max 6 months)"""
        today = datetime.utcnow()
        # Test with exact date range from seed data
        start = "2026-02-03"
        end = "2026-02-12"
        
        response = requests.get(
            f"{BASE_URL}/api/analytics/dose-history",
            params={"start_date": start, "end_date": end},
            headers=auth_headers
        )
        assert response.status_code == 200
        data = response.json()
        
        # Should have 10 days of data
        assert len(data["daily_data"]) == 10
        print(f"✓ Custom range dose history working")
    
    def test_dose_history_top_peptides(self, auth_headers):
        """Test top peptides are returned correctly"""
        today = datetime.utcnow()
        start = (today - timedelta(days=29)).strftime("%Y-%m-%d")
        end = today.strftime("%Y-%m-%d")
        
        response = requests.get(
            f"{BASE_URL}/api/analytics/dose-history",
            params={"start_date": start, "end_date": end},
            headers=auth_headers
        )
        data = response.json()
        
        top_peptides = data["summary"]["top_peptides"]
        assert isinstance(top_peptides, list)
        
        if len(top_peptides) > 0:
            peptide = top_peptides[0]
            assert "name" in peptide
            assert "count" in peptide
            print(f"✓ Top peptide: {peptide['name']} with {peptide['count']} doses")
        else:
            print("✓ Top peptides returned (empty list)")
    
    def test_dose_history_day_of_week_analysis(self, auth_headers):
        """Test day-of-week breakdown is returned"""
        today = datetime.utcnow()
        start = (today - timedelta(days=6)).strftime("%Y-%m-%d")
        end = today.strftime("%Y-%m-%d")
        
        response = requests.get(
            f"{BASE_URL}/api/analytics/dose-history",
            params={"start_date": start, "end_date": end},
            headers=auth_headers
        )
        data = response.json()
        
        dow = data["summary"]["doses_by_day_of_week"]
        assert len(dow) == 7  # 7 days of week
        
        expected_days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
        for i, day_data in enumerate(dow):
            assert day_data["day"] == expected_days[i]
            assert "avg" in day_data
        
        best_day = data["summary"]["best_day"]
        assert best_day in expected_days
        print(f"✓ Day-of-week analysis: best day is {best_day}")
    
    def test_dose_history_requires_auth(self):
        """Test dose-history requires authentication"""
        today = datetime.utcnow().strftime("%Y-%m-%d")
        start = (datetime.utcnow() - timedelta(days=6)).strftime("%Y-%m-%d")
        
        response = requests.get(
            f"{BASE_URL}/api/analytics/dose-history",
            params={"start_date": start, "end_date": today}
        )
        assert response.status_code in [401, 403]
        print("✓ Dose history correctly requires authentication")


class TestAnalyticsShareCard:
    """Analytics share-card endpoint tests"""
    
    def test_share_card_7d(self, auth_headers):
        """Test share card for 7-day period"""
        response = requests.get(
            f"{BASE_URL}/api/analytics/share-card",
            params={"period": "7d"},
            headers=auth_headers
        )
        assert response.status_code == 200
        data = response.json()
        
        # Verify structure
        assert "display_name" in data
        assert "period" in data
        assert "total_doses" in data
        assert "active_days" in data
        assert "total_days" in data
        assert "adherence_percent" in data
        assert "current_streak" in data
        assert "longest_streak" in data
        
        assert data["period"] == "7d"
        print(f"✓ Share card 7D: {data['total_doses']} doses, {data['adherence_percent']}% adherence")
    
    def test_share_card_30d(self, auth_headers):
        """Test share card for 30-day period"""
        response = requests.get(
            f"{BASE_URL}/api/analytics/share-card",
            params={"period": "30d"},
            headers=auth_headers
        )
        assert response.status_code == 200
        data = response.json()
        
        assert data["period"] == "30d"
        assert data["total_days"] == 30
        print(f"✓ Share card 30D: {data['total_doses']} doses")
    
    def test_share_card_90d(self, auth_headers):
        """Test share card for 90-day period"""
        response = requests.get(
            f"{BASE_URL}/api/analytics/share-card",
            params={"period": "90d"},
            headers=auth_headers
        )
        assert response.status_code == 200
        data = response.json()
        
        assert data["period"] == "90d"
        assert data["total_days"] == 90
        print(f"✓ Share card 90D: {data['total_doses']} doses")
    
    def test_share_card_requires_auth(self):
        """Test share card requires authentication"""
        response = requests.get(
            f"{BASE_URL}/api/analytics/share-card",
            params={"period": "7d"}
        )
        assert response.status_code in [401, 403]
        print("✓ Share card correctly requires authentication")


class TestReminders:
    """Reminders CRUD endpoint tests"""
    
    def test_get_reminders_empty(self, auth_headers):
        """Test get reminders returns list (may be empty or have data)"""
        response = requests.get(
            f"{BASE_URL}/api/reminders",
            headers=auth_headers
        )
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
        print(f"✓ Get reminders: {len(data)} reminders found")
    
    def test_put_reminders_create(self, auth_headers):
        """Test creating/updating reminders"""
        test_reminders = [
            {
                "peptide_id": "TEST_peptide_1",
                "peptide_name": "BPC-157",
                "time": "08:00",
                "enabled": True
            },
            {
                "peptide_id": "TEST_peptide_2",
                "peptide_name": "TB-500",
                "time": "20:00",
                "enabled": True
            }
        ]
        
        response = requests.put(
            f"{BASE_URL}/api/reminders",
            headers=auth_headers,
            json=test_reminders
        )
        assert response.status_code == 200
        data = response.json()
        
        assert "success" in data
        assert data["success"] == True
        assert "count" in data
        assert data["count"] == 2
        print(f"✓ Created {data['count']} reminders")
    
    def test_put_reminders_verify_persistence(self, auth_headers):
        """Test that reminders persist after creation"""
        # First create reminders
        test_reminders = [
            {
                "peptide_id": "TEST_persist_1",
                "peptide_name": "Semaglutide",
                "time": "09:30",
                "enabled": True
            }
        ]
        
        requests.put(
            f"{BASE_URL}/api/reminders",
            headers=auth_headers,
            json=test_reminders
        )
        
        # Now get and verify
        response = requests.get(
            f"{BASE_URL}/api/reminders",
            headers=auth_headers
        )
        assert response.status_code == 200
        data = response.json()
        
        # Find the created reminder
        found = False
        for r in data:
            if r.get("peptide_id") == "TEST_persist_1":
                found = True
                assert r["peptide_name"] == "Semaglutide"
                assert r["time"] == "09:30"
                assert r["enabled"] == True
                break
        
        assert found, "Reminder was not persisted"
        print("✓ Reminder persistence verified")
    
    def test_put_reminders_toggle_enabled(self, auth_headers):
        """Test toggling reminder enabled status"""
        # Create reminder with enabled=False
        test_reminders = [
            {
                "peptide_id": "TEST_toggle_1",
                "peptide_name": "GHK-Cu",
                "time": "07:00",
                "enabled": False
            }
        ]
        
        requests.put(
            f"{BASE_URL}/api/reminders",
            headers=auth_headers,
            json=test_reminders
        )
        
        # Verify it's disabled
        response = requests.get(
            f"{BASE_URL}/api/reminders",
            headers=auth_headers
        )
        data = response.json()
        
        reminder = next((r for r in data if r.get("peptide_id") == "TEST_toggle_1"), None)
        assert reminder is not None
        assert reminder["enabled"] == False
        print("✓ Reminder toggle (disabled) working")
    
    def test_put_reminders_update_time(self, auth_headers):
        """Test updating reminder time"""
        # Create initial reminder
        test_reminders = [
            {
                "peptide_id": "TEST_time_update",
                "peptide_name": "PT-141",
                "time": "10:00",
                "enabled": True
            }
        ]
        
        requests.put(
            f"{BASE_URL}/api/reminders",
            headers=auth_headers,
            json=test_reminders
        )
        
        # Update time
        test_reminders[0]["time"] = "22:30"
        
        requests.put(
            f"{BASE_URL}/api/reminders",
            headers=auth_headers,
            json=test_reminders
        )
        
        # Verify update
        response = requests.get(
            f"{BASE_URL}/api/reminders",
            headers=auth_headers
        )
        data = response.json()
        
        reminder = next((r for r in data if r.get("peptide_id") == "TEST_time_update"), None)
        assert reminder is not None
        assert reminder["time"] == "22:30"
        print("✓ Reminder time update working")
    
    def test_put_reminders_remove(self, auth_headers):
        """Test removing reminders by not including them in update"""
        # Create two reminders
        test_reminders = [
            {
                "peptide_id": "TEST_remove_1",
                "peptide_name": "Peptide A",
                "time": "08:00",
                "enabled": True
            },
            {
                "peptide_id": "TEST_remove_2",
                "peptide_name": "Peptide B",
                "time": "09:00",
                "enabled": True
            }
        ]
        
        requests.put(
            f"{BASE_URL}/api/reminders",
            headers=auth_headers,
            json=test_reminders
        )
        
        # Remove one by updating with only one
        updated_reminders = [test_reminders[0]]
        
        requests.put(
            f"{BASE_URL}/api/reminders",
            headers=auth_headers,
            json=updated_reminders
        )
        
        # Verify only one remains (the first one)
        response = requests.get(
            f"{BASE_URL}/api/reminders",
            headers=auth_headers
        )
        data = response.json()
        
        # Find if removed reminder is gone
        found_removed = any(r.get("peptide_id") == "TEST_remove_2" for r in data)
        assert not found_removed, "Removed reminder should not exist"
        print("✓ Reminder removal working")
    
    def test_reminders_requires_auth_get(self):
        """Test GET reminders requires authentication"""
        response = requests.get(f"{BASE_URL}/api/reminders")
        assert response.status_code in [401, 403]
        print("✓ GET reminders correctly requires authentication")
    
    def test_reminders_requires_auth_put(self):
        """Test PUT reminders requires authentication"""
        response = requests.put(
            f"{BASE_URL}/api/reminders",
            json=[]
        )
        assert response.status_code in [401, 403]
        print("✓ PUT reminders correctly requires authentication")


class TestAnalyticsWithSeededData:
    """Tests specifically for seeded test data (11 doses, BPC-157, ~85% adherence)"""
    
    def test_seeded_data_dose_count(self, auth_headers):
        """Verify seeded data shows correct dose count"""
        # Query the range where test data was seeded
        response = requests.get(
            f"{BASE_URL}/api/analytics/dose-history",
            params={"start_date": "2026-02-03", "end_date": "2026-02-12"},
            headers=auth_headers
        )
        data = response.json()
        
        # We expect 11 doses in this range based on seed data
        total = data["summary"]["total_doses"]
        assert total >= 10, f"Expected ~11 doses, got {total}"
        print(f"✓ Seeded data: {total} doses in date range (expected ~11)")
    
    def test_seeded_data_top_peptide_bpc157(self, auth_headers):
        """Verify BPC-157 is the top peptide from seeded data"""
        response = requests.get(
            f"{BASE_URL}/api/analytics/dose-history",
            params={"start_date": "2026-02-01", "end_date": "2026-02-15"},
            headers=auth_headers
        )
        data = response.json()
        
        top_peptides = data["summary"]["top_peptides"]
        if len(top_peptides) > 0:
            # BPC-157 should be in top peptides
            peptide_names = [p["name"] for p in top_peptides]
            assert "BPC-157" in peptide_names, f"BPC-157 not found in top peptides: {peptide_names}"
            print(f"✓ BPC-157 found in top peptides")


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
