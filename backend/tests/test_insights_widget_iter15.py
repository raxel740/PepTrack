"""
Test iteration 15: AI-Powered Insights (with rule-based fallback) and Enhanced Widget Data
Tests: /api/insights, /api/widget/data endpoints and response structure validation
"""
import pytest
import requests
import os
from datetime import datetime

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', 'https://peptide-social-v1.preview.emergentagent.com')

class TestInsightsAndWidgetDataIteration15:
    """Test new features: AI Insights (rule-based fallback) and Enhanced Widget Data"""
    
    @pytest.fixture(autouse=True)
    def setup(self):
        """Login and get auth token"""
        login_response = requests.post(
            f"{BASE_URL}/api/auth/login",
            json={"email": "testuser@test.com", "password": "password123"}
        )
        assert login_response.status_code == 200, f"Login failed: {login_response.text}"
        self.token = login_response.json()["access_token"]
        self.headers = {"Authorization": f"Bearer {self.token}"}
        self.user_id = login_response.json()["user"]["id"]
    
    # ============== HEALTH CHECK ==============
    
    def test_01_health_endpoint(self):
        """Test API health endpoint"""
        response = requests.get(f"{BASE_URL}/api/health")
        assert response.status_code == 200
        data = response.json()
        assert data["status"] == "healthy"
        assert data["database"] == "connected"
        print("PASS: Health endpoint returns healthy status")
    
    # ============== INSIGHTS API TESTS ==============
    
    def test_02_insights_returns_insights_array(self):
        """Test GET /api/insights returns insights array"""
        response = requests.get(f"{BASE_URL}/api/insights", headers=self.headers)
        assert response.status_code == 200
        data = response.json()
        assert "insights" in data, "Response missing 'insights' key"
        assert isinstance(data["insights"], list), "insights should be a list"
        print(f"PASS: Insights endpoint returns array with {len(data['insights'])} insights")
    
    def test_03_insights_returns_non_empty_list(self):
        """Test GET /api/insights returns non-empty insights (rule-based fallback working)"""
        response = requests.get(f"{BASE_URL}/api/insights", headers=self.headers)
        assert response.status_code == 200
        data = response.json()
        # Should have at least some insights - either AI or rule-based
        assert len(data["insights"]) > 0, "Should return at least one insight (rule-based fallback should generate insights)"
        print(f"PASS: Insights endpoint returns non-empty list with {len(data['insights'])} insights")
    
    def test_04_insights_has_source_field(self):
        """Test GET /api/insights has 'source' field set to 'rule-based' or 'ai'"""
        response = requests.get(f"{BASE_URL}/api/insights", headers=self.headers)
        assert response.status_code == 200
        data = response.json()
        assert "source" in data, "Response missing 'source' field"
        assert data["source"] in ["rule-based", "ai"], f"source should be 'rule-based' or 'ai', got: {data['source']}"
        print(f"PASS: Insights source field present: '{data['source']}'")
    
    def test_05_insights_has_adherence_pct(self):
        """Test GET /api/insights has 'adherence_pct' field"""
        response = requests.get(f"{BASE_URL}/api/insights", headers=self.headers)
        assert response.status_code == 200
        data = response.json()
        assert "adherence_pct" in data, "Response missing 'adherence_pct' field"
        assert isinstance(data["adherence_pct"], (int, float)), f"adherence_pct should be numeric, got: {type(data['adherence_pct'])}"
        assert 0 <= data["adherence_pct"] <= 100, f"adherence_pct should be 0-100, got: {data['adherence_pct']}"
        print(f"PASS: Insights adherence_pct field present: {data['adherence_pct']}%")
    
    def test_06_insights_has_generated_at(self):
        """Test GET /api/insights has 'generated_at' field"""
        response = requests.get(f"{BASE_URL}/api/insights", headers=self.headers)
        assert response.status_code == 200
        data = response.json()
        assert "generated_at" in data, "Response missing 'generated_at' field"
        # Should be ISO format
        try:
            datetime.fromisoformat(data["generated_at"].replace('Z', '+00:00'))
            print(f"PASS: Insights generated_at field present and valid ISO format: {data['generated_at']}")
        except ValueError:
            pytest.fail(f"generated_at should be valid ISO format, got: {data['generated_at']}")
    
    def test_07_insights_cards_have_required_fields(self):
        """Test that insight cards have type, icon, title, message fields"""
        response = requests.get(f"{BASE_URL}/api/insights", headers=self.headers)
        assert response.status_code == 200
        data = response.json()
        
        if len(data["insights"]) > 0:
            for idx, insight in enumerate(data["insights"]):
                assert "type" in insight, f"Insight {idx} missing 'type'"
                assert "icon" in insight, f"Insight {idx} missing 'icon'"
                assert "title" in insight, f"Insight {idx} missing 'title'"
                assert "message" in insight, f"Insight {idx} missing 'message'"
                # Type should be one of the valid types
                valid_types = ["success", "warning", "tip", "caution", "milestone"]
                assert insight["type"] in valid_types, f"Insight {idx} has invalid type: {insight['type']}"
        print(f"PASS: All {len(data['insights'])} insight cards have required fields (type, icon, title, message)")
    
    # ============== WIDGET DATA API TESTS ==============
    
    def test_08_widget_data_returns_adherence_pct(self):
        """Test GET /api/widget/data returns adherence_pct field"""
        response = requests.get(f"{BASE_URL}/api/widget/data", headers=self.headers)
        assert response.status_code == 200
        data = response.json()
        assert "adherence_pct" in data, "Response missing 'adherence_pct' field"
        assert isinstance(data["adherence_pct"], (int, float)), f"adherence_pct should be numeric, got: {type(data['adherence_pct'])}"
        print(f"PASS: Widget data adherence_pct field present: {data['adherence_pct']}%")
    
    def test_09_widget_data_returns_weekly_adherence_array(self):
        """Test GET /api/widget/data returns weekly_adherence array with 7 days"""
        response = requests.get(f"{BASE_URL}/api/widget/data", headers=self.headers)
        assert response.status_code == 200
        data = response.json()
        assert "weekly_adherence" in data, "Response missing 'weekly_adherence' field"
        assert isinstance(data["weekly_adherence"], list), "weekly_adherence should be a list"
        assert len(data["weekly_adherence"]) == 7, f"weekly_adherence should have 7 days, got: {len(data['weekly_adherence'])}"
        print(f"PASS: Widget data weekly_adherence array has 7 days")
    
    def test_10_widget_weekly_adherence_item_fields(self):
        """Test GET /api/widget/data weekly_adherence items have day, date, completed, expected, pct fields"""
        response = requests.get(f"{BASE_URL}/api/widget/data", headers=self.headers)
        assert response.status_code == 200
        data = response.json()
        
        for idx, day_data in enumerate(data["weekly_adherence"]):
            assert "day" in day_data, f"Weekly adherence day {idx} missing 'day' field"
            assert "date" in day_data, f"Weekly adherence day {idx} missing 'date' field"
            assert "completed" in day_data, f"Weekly adherence day {idx} missing 'completed' field"
            assert "expected" in day_data, f"Weekly adherence day {idx} missing 'expected' field"
            assert "pct" in day_data, f"Weekly adherence day {idx} missing 'pct' field"
            # Validate day format (e.g., "Mon", "Tue")
            assert len(day_data["day"]) >= 2, f"Day label should be at least 2 chars: {day_data['day']}"
            # Validate date format (e.g., "2026-01-15")
            assert len(day_data["date"]) == 10, f"Date should be YYYY-MM-DD format: {day_data['date']}"
        print(f"PASS: All weekly_adherence items have required fields (day, date, completed, expected, pct)")
    
    def test_11_widget_data_returns_upcoming_doses_array(self):
        """Test GET /api/widget/data returns upcoming_doses array"""
        response = requests.get(f"{BASE_URL}/api/widget/data", headers=self.headers)
        assert response.status_code == 200
        data = response.json()
        assert "upcoming_doses" in data, "Response missing 'upcoming_doses' field"
        assert isinstance(data["upcoming_doses"], list), "upcoming_doses should be a list"
        print(f"PASS: Widget data upcoming_doses array present with {len(data['upcoming_doses'])} doses")
    
    def test_12_widget_data_returns_streak_and_today_stats(self):
        """Test GET /api/widget/data returns current_streak, doses_completed_today, doses_remaining_today"""
        response = requests.get(f"{BASE_URL}/api/widget/data", headers=self.headers)
        assert response.status_code == 200
        data = response.json()
        
        assert "current_streak" in data, "Response missing 'current_streak' field"
        assert isinstance(data["current_streak"], int), f"current_streak should be int, got: {type(data['current_streak'])}"
        
        assert "doses_completed_today" in data, "Response missing 'doses_completed_today' field"
        assert isinstance(data["doses_completed_today"], int), f"doses_completed_today should be int, got: {type(data['doses_completed_today'])}"
        
        assert "doses_remaining_today" in data, "Response missing 'doses_remaining_today' field"
        assert isinstance(data["doses_remaining_today"], int), f"doses_remaining_today should be int, got: {type(data['doses_remaining_today'])}"
        
        print(f"PASS: Widget data has streak={data['current_streak']}, completed={data['doses_completed_today']}, remaining={data['doses_remaining_today']}")
    
    def test_13_widget_data_returns_next_dose(self):
        """Test GET /api/widget/data returns next_dose field (can be null)"""
        response = requests.get(f"{BASE_URL}/api/widget/data", headers=self.headers)
        assert response.status_code == 200
        data = response.json()
        assert "next_dose" in data, "Response missing 'next_dose' field"
        # next_dose can be null or dict
        if data["next_dose"] is not None:
            assert isinstance(data["next_dose"], dict), f"next_dose should be dict or null, got: {type(data['next_dose'])}"
            assert "peptide_name" in data["next_dose"], "next_dose missing 'peptide_name'"
        print(f"PASS: Widget data has next_dose field: {data['next_dose'] is not None}")
    
    def test_14_widget_data_returns_last_updated(self):
        """Test GET /api/widget/data returns last_updated field"""
        response = requests.get(f"{BASE_URL}/api/widget/data", headers=self.headers)
        assert response.status_code == 200
        data = response.json()
        assert "last_updated" in data, "Response missing 'last_updated' field"
        print(f"PASS: Widget data has last_updated: {data['last_updated']}")
    
    # ============== WIDGET NEXT-DOSE LIGHTWEIGHT ENDPOINT ==============
    
    def test_15_widget_next_dose_endpoint(self):
        """Test GET /api/widget/next-dose lightweight endpoint"""
        response = requests.get(f"{BASE_URL}/api/widget/next-dose", headers=self.headers)
        assert response.status_code == 200
        data = response.json()
        assert "next_dose" in data
        assert "current_streak" in data
        assert "doses_remaining_today" in data
        assert "last_updated" in data
        print(f"PASS: Widget next-dose endpoint returns required fields")
    
    # ============== VERIFY DATA STRUCTURE FOR TEST USER ==============
    
    def test_16_insights_full_response_structure(self):
        """Verify complete insights response structure for test user"""
        response = requests.get(f"{BASE_URL}/api/insights", headers=self.headers)
        assert response.status_code == 200
        data = response.json()
        
        print("\n=== INSIGHTS RESPONSE SUMMARY ===")
        print(f"  Source: {data['source']}")
        print(f"  Adherence: {data['adherence_pct']}%")
        print(f"  Generated at: {data['generated_at']}")
        print(f"  Number of insights: {len(data['insights'])}")
        for i, ins in enumerate(data['insights'][:5]):  # Show first 5
            print(f"    [{i+1}] [{ins['type'].upper()}] {ins['title']}")
        
        # We expect rule-based since LLM key is inactive
        assert data["source"] in ["rule-based", "ai"], "Source should be rule-based or ai"
        print("\nPASS: Full insights response structure validated")
    
    def test_17_widget_data_full_response_structure(self):
        """Verify complete widget data response structure"""
        response = requests.get(f"{BASE_URL}/api/widget/data", headers=self.headers)
        assert response.status_code == 200
        data = response.json()
        
        print("\n=== WIDGET DATA RESPONSE SUMMARY ===")
        print(f"  Adherence: {data['adherence_pct']}%")
        print(f"  Current Streak: {data['current_streak']}")
        print(f"  Completed Today: {data['doses_completed_today']}")
        print(f"  Remaining Today: {data['doses_remaining_today']}")
        print(f"  Weekly Adherence ({len(data['weekly_adherence'])} days):")
        for day in data['weekly_adherence']:
            print(f"    {day['day']} ({day['date']}): {day['completed']}/{day['expected']} ({day['pct']}%)")
        print(f"  Upcoming Doses: {len(data['upcoming_doses'])} doses")
        if data['next_dose']:
            print(f"  Next Dose: {data['next_dose'].get('peptide_name')} at {data['next_dose'].get('reminder_time')}")
        else:
            print("  Next Dose: None")
        print(f"  Last Updated: {data['last_updated']}")
        
        print("\nPASS: Full widget data response structure validated")


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
