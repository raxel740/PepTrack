"""
Backend API tests for Injection Sites feature
Tests: GET /injection-sites, POST /injection-sites/log, GET /injection-sites/history
"""
import pytest
import requests
import os

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', '').rstrip('/')

# Test credentials
TEST_EMAIL = "testuser@test.com"
TEST_PASSWORD = "password123"


class TestInjectionSitesAPI:
    """Test Injection Sites API endpoints"""
    
    auth_token = None
    
    @pytest.fixture(autouse=True)
    def setup(self):
        """Setup - Login and get auth token"""
        if not TestInjectionSitesAPI.auth_token:
            response = requests.post(f"{BASE_URL}/api/auth/login", json={
                "email": TEST_EMAIL,
                "password": TEST_PASSWORD
            })
            if response.status_code == 200:
                TestInjectionSitesAPI.auth_token = response.json().get("access_token")
            else:
                pytest.skip(f"Authentication failed: {response.status_code} - {response.text}")
        
        self.headers = {
            "Authorization": f"Bearer {TestInjectionSitesAPI.auth_token}",
            "Content-Type": "application/json"
        }

    # === Test GET /injection-sites ===
    def test_get_injection_sites_returns_200(self):
        """Test GET /injection-sites returns 200 status"""
        response = requests.get(f"{BASE_URL}/api/injection-sites", headers=self.headers)
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        print("✓ GET /injection-sites returns 200")

    def test_get_injection_sites_returns_sites_array(self):
        """Test that response contains sites array"""
        response = requests.get(f"{BASE_URL}/api/injection-sites", headers=self.headers)
        data = response.json()
        assert "sites" in data, "Response should contain 'sites' key"
        assert isinstance(data["sites"], list), "sites should be a list"
        print(f"✓ Sites array returned with {len(data['sites'])} sites")

    def test_get_injection_sites_returns_recommended_site(self):
        """Test that response contains recommended_site"""
        response = requests.get(f"{BASE_URL}/api/injection-sites", headers=self.headers)
        data = response.json()
        assert "recommended_site" in data, "Response should contain 'recommended_site' key"
        print(f"✓ Recommended site returned: {data['recommended_site']}")

    def test_get_injection_sites_has_default_sites(self):
        """Test that default sites are created for new users"""
        response = requests.get(f"{BASE_URL}/api/injection-sites", headers=self.headers)
        data = response.json()
        sites = data.get("sites", [])
        
        # Should have 11 default sites
        assert len(sites) >= 11, f"Expected at least 11 default sites, got {len(sites)}"
        
        # Verify expected body areas
        body_areas = set(site["body_area"] for site in sites)
        expected_areas = {"arm", "glute", "abdomen", "thigh"}
        assert expected_areas.issubset(body_areas), f"Missing body areas. Got: {body_areas}"
        print(f"✓ Default sites present with body areas: {body_areas}")

    def test_site_structure(self):
        """Test that each site has required fields"""
        response = requests.get(f"{BASE_URL}/api/injection-sites", headers=self.headers)
        data = response.json()
        sites = data.get("sites", [])
        
        if sites:
            site = sites[0]
            required_fields = ["id", "site_name", "body_area", "use_count"]
            for field in required_fields:
                assert field in site, f"Site missing required field: {field}"
            print(f"✓ Site structure verified: {list(site.keys())}")

    # === Test POST /injection-sites/log ===
    def test_log_injection_success(self):
        """Test logging an injection at a site"""
        log_data = {
            "peptide_name": "BPC-157",
            "site_name": "Left Deltoid",
            "body_area": "arm",
            "notes": "Test injection log"
        }
        response = requests.post(f"{BASE_URL}/api/injection-sites/log", 
                                 headers=self.headers, json=log_data)
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        data = response.json()
        assert data.get("success") == True, "Response should have success: True"
        assert "log_id" in data, "Response should contain log_id"
        print(f"✓ Injection logged successfully with ID: {data['log_id']}")

    def test_log_injection_updates_site_stats(self):
        """Test that logging injection updates site use_count and last_used"""
        # Get initial site stats
        response = requests.get(f"{BASE_URL}/api/injection-sites", headers=self.headers)
        sites_before = response.json().get("sites", [])
        
        # Find Right Deltoid
        right_deltoid_before = next((s for s in sites_before if s["site_name"] == "Right Deltoid"), None)
        initial_count = right_deltoid_before.get("use_count", 0) if right_deltoid_before else 0
        
        # Log injection to Right Deltoid
        log_data = {
            "peptide_name": "TB-500",
            "site_name": "Right Deltoid",
            "body_area": "arm"
        }
        requests.post(f"{BASE_URL}/api/injection-sites/log", headers=self.headers, json=log_data)
        
        # Check updated stats
        response = requests.get(f"{BASE_URL}/api/injection-sites", headers=self.headers)
        sites_after = response.json().get("sites", [])
        right_deltoid_after = next((s for s in sites_after if s["site_name"] == "Right Deltoid"), None)
        
        assert right_deltoid_after is not None, "Right Deltoid site should exist"
        assert right_deltoid_after.get("use_count", 0) == initial_count + 1, "Use count should increment"
        assert right_deltoid_after.get("last_used") is not None, "last_used should be set"
        print(f"✓ Site stats updated: use_count={right_deltoid_after['use_count']}, last_used={right_deltoid_after['last_used'][:10]}")

    def test_log_injection_with_notes(self):
        """Test logging injection with notes"""
        log_data = {
            "peptide_name": "Semaglutide",
            "site_name": "Abdomen Left",
            "body_area": "abdomen",
            "notes": "First subcutaneous injection, minimal pain"
        }
        response = requests.post(f"{BASE_URL}/api/injection-sites/log",
                                 headers=self.headers, json=log_data)
        assert response.status_code == 200
        print("✓ Injection logged with notes successfully")

    # === Test GET /injection-sites/history ===
    def test_get_injection_history_returns_200(self):
        """Test GET /injection-sites/history returns 200"""
        response = requests.get(f"{BASE_URL}/api/injection-sites/history", headers=self.headers)
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        print("✓ GET /injection-sites/history returns 200")

    def test_get_injection_history_returns_array(self):
        """Test that history returns array of logs"""
        response = requests.get(f"{BASE_URL}/api/injection-sites/history", headers=self.headers)
        data = response.json()
        assert isinstance(data, list), "History should be a list"
        print(f"✓ History returned as array with {len(data)} logs")

    def test_get_injection_history_with_limit(self):
        """Test history endpoint with limit parameter"""
        response = requests.get(f"{BASE_URL}/api/injection-sites/history?limit=5", headers=self.headers)
        assert response.status_code == 200
        data = response.json()
        assert len(data) <= 5, f"Expected max 5 logs, got {len(data)}"
        print(f"✓ History limit works: requested 5, got {len(data)}")

    def test_injection_log_structure(self):
        """Test that log entries have required fields"""
        response = requests.get(f"{BASE_URL}/api/injection-sites/history", headers=self.headers)
        logs = response.json()
        
        if logs:
            log = logs[0]
            required_fields = ["id", "peptide_name", "site_name", "body_area", "timestamp"]
            for field in required_fields:
                assert field in log, f"Log missing required field: {field}"
            print(f"✓ Log structure verified: {list(log.keys())}")

    # === Test Body Area Filtering Logic ===
    def test_sites_have_correct_body_areas(self):
        """Test that all sites have valid body areas"""
        response = requests.get(f"{BASE_URL}/api/injection-sites", headers=self.headers)
        sites = response.json().get("sites", [])
        
        valid_areas = {"arm", "glute", "abdomen", "thigh"}
        for site in sites:
            assert site["body_area"] in valid_areas, f"Invalid body area: {site['body_area']}"
        print(f"✓ All {len(sites)} sites have valid body areas")

    def test_sites_grouped_by_body_area(self):
        """Test that sites can be grouped by body area for tabs"""
        response = requests.get(f"{BASE_URL}/api/injection-sites", headers=self.headers)
        sites = response.json().get("sites", [])
        
        areas = {}
        for site in sites:
            area = site["body_area"]
            if area not in areas:
                areas[area] = []
            areas[area].append(site["site_name"])
        
        # Verify expected distribution
        assert len(areas.get("arm", [])) >= 4, "Should have at least 4 arm sites (Left/Right Deltoid, Tricep)"
        assert len(areas.get("glute", [])) >= 2, "Should have at least 2 glute sites"
        assert len(areas.get("abdomen", [])) >= 3, "Should have at least 3 abdomen sites"
        assert len(areas.get("thigh", [])) >= 2, "Should have at least 2 thigh sites"
        print(f"✓ Sites grouped correctly: arm={len(areas.get('arm', []))}, glute={len(areas.get('glute', []))}, abdomen={len(areas.get('abdomen', []))}, thigh={len(areas.get('thigh', []))}")


if __name__ == "__main__":
    pytest.main([__file__, "-v"])
