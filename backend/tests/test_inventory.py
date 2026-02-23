"""
Test suite for PepTrack Inventory Features: Vials, Stacks, and Costs APIs
Tests the following endpoints:
- GET /api/vials - Get user's active vials
- POST /api/vials - Create new vial
- PUT /api/vials/{id} - Update vial
- DELETE /api/vials/{id} - Delete vial
- GET /api/stacks - Get user's stacks
- POST /api/stacks - Create new stack
- DELETE /api/stacks/{id} - Delete stack
- POST /api/stacks/{id}/apply - Apply stack to protocol
- GET /api/costs/summary - Get cost tracking summary
"""
import pytest
import requests
import os
import uuid

# Base URL from environment
BASE_URL = os.environ.get('EXPO_PUBLIC_BACKEND_URL', 'https://dose-tracker-staging-1.preview.emergentagent.com')

# Test user credentials
TEST_EMAIL = f"test_inventory_{uuid.uuid4().hex[:8]}@test.com"
TEST_PASSWORD = "password123"
TEST_DISPLAY_NAME = "Inventory Test User"


class TestInventoryAPIs:
    """Test suite for Vials, Stacks, and Costs APIs"""
    
    @pytest.fixture(scope="class")
    def auth_token(self):
        """Register a test user and get auth token"""
        # Register new user
        response = requests.post(
            f"{BASE_URL}/api/auth/register",
            json={
                "email": TEST_EMAIL,
                "password": TEST_PASSWORD,
                "display_name": TEST_DISPLAY_NAME
            }
        )
        if response.status_code == 200:
            return response.json().get("access_token")
        elif response.status_code == 400:
            # User exists, try login
            response = requests.post(
                f"{BASE_URL}/api/auth/login",
                json={
                    "email": TEST_EMAIL,
                    "password": TEST_PASSWORD
                }
            )
            if response.status_code == 200:
                return response.json().get("access_token")
        pytest.skip(f"Could not authenticate: {response.text}")
    
    @pytest.fixture(scope="class")
    def headers(self, auth_token):
        """Headers with auth token"""
        return {
            "Authorization": f"Bearer {auth_token}",
            "Content-Type": "application/json"
        }
    
    @pytest.fixture(scope="class")
    def peptide_data(self, headers):
        """Get a peptide from the database to use in tests"""
        response = requests.get(f"{BASE_URL}/api/peptides", headers=headers)
        if response.status_code == 200 and len(response.json()) > 0:
            peptide = response.json()[0]
            return {"id": peptide["id"], "name": peptide["name"]}
        return {"id": "test-peptide-id", "name": "BPC-157"}
    
    # ============== VIALS API TESTS ==============
    
    def test_get_vials_empty(self, headers):
        """Test GET /api/vials returns empty list for new user"""
        response = requests.get(f"{BASE_URL}/api/vials", headers=headers)
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        data = response.json()
        assert isinstance(data, list), "Response should be a list"
        print(f"GET /api/vials - Status: {response.status_code}, Items: {len(data)}")
    
    def test_create_vial(self, headers, peptide_data):
        """Test POST /api/vials creates a new vial"""
        vial_data = {
            "peptide_id": peptide_data["id"],
            "peptide_name": peptide_data["name"],
            "total_amount_mg": 5.0,
            "cost": 45.99,
            "reconstitution_ml": 2.0,
            "notes": "TEST_vial for testing"
        }
        
        response = requests.post(
            f"{BASE_URL}/api/vials",
            json=vial_data,
            headers=headers
        )
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        data = response.json()
        
        # Validate response structure and values
        assert "id" in data, "Response should contain 'id'"
        assert data["peptide_name"] == peptide_data["name"], "Peptide name mismatch"
        assert data["total_amount_mg"] == 5.0, "Total amount mismatch"
        assert data["remaining_amount_mg"] == 5.0, "Remaining should equal total for new vial"
        assert data["cost"] == 45.99, "Cost mismatch"
        assert data["is_active"] == True, "New vial should be active"
        
        # Store vial ID for later tests
        pytest.vial_id = data["id"]
        print(f"POST /api/vials - Created vial: {data['id']}")
    
    def test_get_vials_after_create(self, headers):
        """Test GET /api/vials returns created vial"""
        response = requests.get(f"{BASE_URL}/api/vials", headers=headers)
        assert response.status_code == 200
        data = response.json()
        assert len(data) >= 1, "Should have at least one vial"
        
        # Find our test vial
        test_vial = next((v for v in data if v.get("id") == pytest.vial_id), None)
        assert test_vial is not None, "Created vial should be in list"
        print(f"GET /api/vials - Found {len(data)} vials")
    
    def test_update_vial(self, headers):
        """Test PUT /api/vials/{id} updates vial"""
        update_data = {
            "remaining_amount_mg": 3.5,
            "notes": "TEST_vial updated notes"
        }
        
        response = requests.put(
            f"{BASE_URL}/api/vials/{pytest.vial_id}",
            json=update_data,
            headers=headers
        )
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        data = response.json()
        assert data["remaining_amount_mg"] == 3.5, "Remaining amount not updated"
        assert "updated notes" in data["notes"], "Notes not updated"
        print(f"PUT /api/vials/{pytest.vial_id} - Updated successfully")
    
    def test_get_low_stock_vials(self, headers, peptide_data):
        """Test GET /api/vials/low-stock returns vials with <20% remaining"""
        import time
        
        # Create a low stock vial
        low_stock_vial = {
            "peptide_id": peptide_data["id"],
            "peptide_name": peptide_data["name"],
            "total_amount_mg": 10.0,
            "cost": 50.0,
            "notes": "TEST_low_stock_vial"
        }
        
        create_resp = requests.post(
            f"{BASE_URL}/api/vials",
            json=low_stock_vial,
            headers=headers
        )
        assert create_resp.status_code == 200
        low_stock_id = create_resp.json()["id"]
        
        # Update to low stock (15% remaining)
        update_resp = requests.put(
            f"{BASE_URL}/api/vials/{low_stock_id}",
            json={"remaining_amount_mg": 1.5},
            headers=headers
        )
        assert update_resp.status_code == 200
        
        # Check low stock endpoint with retry for flaky network
        for attempt in range(3):
            response = requests.get(f"{BASE_URL}/api/vials/low-stock", headers=headers)
            if response.status_code == 200:
                break
            time.sleep(0.5)
        
        assert response.status_code == 200, f"Got {response.status_code} after 3 retries"
        data = response.json()
        assert isinstance(data, list), "Response should be a list"
        
        # Our low stock vial should be there
        low_stock_found = any(v.get("id") == low_stock_id for v in data)
        assert low_stock_found, "Low stock vial should be in low-stock list"
        print(f"GET /api/vials/low-stock - Found {len(data)} low stock vials")
        
        # Cleanup
        requests.delete(f"{BASE_URL}/api/vials/{low_stock_id}", headers=headers)
    
    # ============== STACKS API TESTS ==============
    
    def test_get_stacks_empty(self, headers):
        """Test GET /api/stacks returns empty list for new user"""
        response = requests.get(f"{BASE_URL}/api/stacks", headers=headers)
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list), "Response should be a list"
        print(f"GET /api/stacks - Status: {response.status_code}, Items: {len(data)}")
    
    def test_create_stack(self, headers, peptide_data):
        """Test POST /api/stacks creates a new stack"""
        stack_data = {
            "name": "TEST_Healing Stack",
            "description": "Test healing peptide combination",
            "category": "Healing",
            "peptides": [
                {
                    "peptide_id": peptide_data["id"],
                    "peptide_name": peptide_data["name"],
                    "dose_mcg": 250.0,
                    "frequency": "daily",
                    "timing": "morning"
                }
            ],
            "is_public": False
        }
        
        response = requests.post(
            f"{BASE_URL}/api/stacks",
            json=stack_data,
            headers=headers
        )
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        data = response.json()
        
        # Validate response structure
        assert "id" in data, "Response should contain 'id'"
        assert data["name"] == "TEST_Healing Stack", "Name mismatch"
        assert data["category"] == "Healing", "Category mismatch"
        assert len(data["peptides"]) == 1, "Should have 1 peptide"
        assert data["peptides"][0]["dose_mcg"] == 250.0, "Dose mismatch"
        
        pytest.stack_id = data["id"]
        print(f"POST /api/stacks - Created stack: {data['id']}")
    
    def test_get_stacks_after_create(self, headers):
        """Test GET /api/stacks returns created stack"""
        response = requests.get(f"{BASE_URL}/api/stacks", headers=headers)
        assert response.status_code == 200
        data = response.json()
        assert len(data) >= 1, "Should have at least one stack"
        
        # Find our test stack
        test_stack = next((s for s in data if s.get("id") == pytest.stack_id), None)
        assert test_stack is not None, "Created stack should be in list"
        print(f"GET /api/stacks - Found {len(data)} stacks")
    
    def test_update_stack(self, headers, peptide_data):
        """Test PUT /api/stacks/{id} updates stack"""
        update_data = {
            "name": "TEST_Updated Healing Stack",
            "description": "Updated description",
            "peptides": [
                {
                    "peptide_id": peptide_data["id"],
                    "peptide_name": peptide_data["name"],
                    "dose_mcg": 300.0,
                    "frequency": "eod",
                    "timing": "evening"
                }
            ]
        }
        
        response = requests.put(
            f"{BASE_URL}/api/stacks/{pytest.stack_id}",
            json=update_data,
            headers=headers
        )
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        data = response.json()
        assert data["name"] == "TEST_Updated Healing Stack", "Name not updated"
        assert data["peptides"][0]["dose_mcg"] == 300.0, "Peptide dose not updated"
        print(f"PUT /api/stacks/{pytest.stack_id} - Updated successfully")
    
    def test_apply_stack_to_protocol(self, headers):
        """Test POST /api/stacks/{id}/apply creates a protocol from stack"""
        response = requests.post(
            f"{BASE_URL}/api/stacks/{pytest.stack_id}/apply",
            headers=headers
        )
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        data = response.json()
        
        # Validate protocol was created
        assert "id" in data, "Response should contain protocol 'id'"
        assert "peptides" in data, "Response should contain 'peptides'"
        assert len(data["peptides"]) >= 1, "Protocol should have peptides from stack"
        
        pytest.protocol_id = data["id"]
        print(f"POST /api/stacks/{pytest.stack_id}/apply - Created protocol: {data['id']}")
    
    def test_get_community_stacks(self, headers):
        """Test GET /api/stacks/community returns public stacks"""
        response = requests.get(f"{BASE_URL}/api/stacks/community", headers=headers)
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list), "Response should be a list"
        print(f"GET /api/stacks/community - Found {len(data)} community stacks")
    
    # ============== COSTS API TESTS ==============
    
    def test_get_costs_summary(self, headers):
        """Test GET /api/costs/summary returns cost tracking data"""
        response = requests.get(f"{BASE_URL}/api/costs/summary", headers=headers)
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        data = response.json()
        
        # Validate response structure
        assert "total_spent" in data, "Response should contain 'total_spent'"
        assert "monthly_average" in data, "Response should contain 'monthly_average'"
        assert "cost_per_dose_average" in data, "Response should contain 'cost_per_dose_average'"
        assert "by_peptide" in data, "Response should contain 'by_peptide'"
        
        # Validate data types
        assert isinstance(data["total_spent"], (int, float)), "total_spent should be numeric"
        assert isinstance(data["monthly_average"], (int, float)), "monthly_average should be numeric"
        assert isinstance(data["by_peptide"], dict), "by_peptide should be a dict"
        
        # If we created vials with costs, total should be > 0
        if data["total_spent"] > 0:
            print(f"GET /api/costs/summary - Total spent: ${data['total_spent']:.2f}")
        else:
            print(f"GET /api/costs/summary - No costs recorded yet")
    
    def test_costs_reflect_vial_costs(self, headers, peptide_data):
        """Test that cost summary includes vial costs"""
        # Get initial costs
        initial_resp = requests.get(f"{BASE_URL}/api/costs/summary", headers=headers)
        initial_total = initial_resp.json().get("total_spent", 0)
        
        # Create a vial with cost
        vial_cost = 75.00
        vial_data = {
            "peptide_id": peptide_data["id"],
            "peptide_name": peptide_data["name"],
            "total_amount_mg": 10.0,
            "cost": vial_cost,
            "notes": "TEST_cost_tracking_vial"
        }
        
        create_resp = requests.post(
            f"{BASE_URL}/api/vials",
            json=vial_data,
            headers=headers
        )
        assert create_resp.status_code == 200
        new_vial_id = create_resp.json()["id"]
        
        # Check costs updated
        updated_resp = requests.get(f"{BASE_URL}/api/costs/summary", headers=headers)
        updated_total = updated_resp.json().get("total_spent", 0)
        
        assert updated_total >= initial_total + vial_cost, f"Total should increase by at least {vial_cost}"
        print(f"Cost tracking verified: ${initial_total:.2f} -> ${updated_total:.2f}")
        
        # Cleanup
        requests.delete(f"{BASE_URL}/api/vials/{new_vial_id}", headers=headers)
    
    # ============== CLEANUP TESTS ==============
    
    def test_delete_vial(self, headers):
        """Test DELETE /api/vials/{id} removes vial"""
        response = requests.delete(
            f"{BASE_URL}/api/vials/{pytest.vial_id}",
            headers=headers
        )
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        
        # Verify vial is deleted
        get_response = requests.get(f"{BASE_URL}/api/vials", headers=headers)
        vials = get_response.json()
        deleted_vial = next((v for v in vials if v.get("id") == pytest.vial_id), None)
        assert deleted_vial is None, "Deleted vial should not appear in list"
        print(f"DELETE /api/vials/{pytest.vial_id} - Deleted successfully")
    
    def test_delete_stack(self, headers):
        """Test DELETE /api/stacks/{id} removes stack"""
        response = requests.delete(
            f"{BASE_URL}/api/stacks/{pytest.stack_id}",
            headers=headers
        )
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        
        # Verify stack is deleted
        get_response = requests.get(f"{BASE_URL}/api/stacks", headers=headers)
        stacks = get_response.json()
        deleted_stack = next((s for s in stacks if s.get("id") == pytest.stack_id), None)
        assert deleted_stack is None, "Deleted stack should not appear in list"
        print(f"DELETE /api/stacks/{pytest.stack_id} - Deleted successfully")
    
    # Cleanup protocol created by apply test
    def test_cleanup_protocol(self, headers):
        """Cleanup: Delete protocol created by apply stack test"""
        if hasattr(pytest, 'protocol_id'):
            response = requests.delete(
                f"{BASE_URL}/api/protocols/{pytest.protocol_id}",
                headers=headers
            )
            print(f"Cleanup: Protocol {pytest.protocol_id} deleted")


class TestInventoryEdgeCases:
    """Test edge cases and error handling for inventory APIs"""
    
    @pytest.fixture(scope="class")
    def auth_token(self):
        """Register a test user"""
        email = f"test_edge_{uuid.uuid4().hex[:8]}@test.com"
        response = requests.post(
            f"{BASE_URL}/api/auth/register",
            json={
                "email": email,
                "password": "password123",
                "display_name": "Edge Case Test User"
            }
        )
        if response.status_code == 200:
            return response.json().get("access_token")
        pytest.skip("Could not authenticate")
    
    @pytest.fixture(scope="class")
    def headers(self, auth_token):
        return {
            "Authorization": f"Bearer {auth_token}",
            "Content-Type": "application/json"
        }
    
    def test_get_nonexistent_vial_404(self, headers):
        """Test updating nonexistent vial returns 404"""
        fake_id = str(uuid.uuid4())
        response = requests.put(
            f"{BASE_URL}/api/vials/{fake_id}",
            json={"remaining_amount_mg": 1.0},
            headers=headers
        )
        assert response.status_code == 404, f"Expected 404, got {response.status_code}"
        print("PUT /api/vials/{fake_id} - Returns 404 as expected")
    
    def test_delete_nonexistent_vial_404(self, headers):
        """Test deleting nonexistent vial returns 404"""
        fake_id = str(uuid.uuid4())
        response = requests.delete(
            f"{BASE_URL}/api/vials/{fake_id}",
            headers=headers
        )
        assert response.status_code == 404, f"Expected 404, got {response.status_code}"
        print("DELETE /api/vials/{fake_id} - Returns 404 as expected")
    
    def test_delete_nonexistent_stack_404(self, headers):
        """Test deleting nonexistent stack returns 404"""
        fake_id = str(uuid.uuid4())
        response = requests.delete(
            f"{BASE_URL}/api/stacks/{fake_id}",
            headers=headers
        )
        assert response.status_code == 404, f"Expected 404, got {response.status_code}"
        print("DELETE /api/stacks/{fake_id} - Returns 404 as expected")
    
    def test_apply_nonexistent_stack_404(self, headers):
        """Test applying nonexistent stack returns 404"""
        fake_id = str(uuid.uuid4())
        response = requests.post(
            f"{BASE_URL}/api/stacks/{fake_id}/apply",
            headers=headers
        )
        assert response.status_code == 404, f"Expected 404, got {response.status_code}"
        print("POST /api/stacks/{fake_id}/apply - Returns 404 as expected")
    
    def test_vial_concentration_calculation(self, headers):
        """Test that concentration is calculated correctly when reconstitution_ml is provided"""
        peptide_resp = requests.get(f"{BASE_URL}/api/peptides", headers=headers)
        peptide = peptide_resp.json()[0] if peptide_resp.json() else {"id": "test", "name": "Test"}
        
        vial_data = {
            "peptide_id": peptide["id"],
            "peptide_name": peptide["name"],
            "total_amount_mg": 5.0,  # 5mg = 5000mcg
            "reconstitution_ml": 2.0,  # 2mL BAC water
            "notes": "TEST_concentration_calc"
        }
        
        response = requests.post(
            f"{BASE_URL}/api/vials",
            json=vial_data,
            headers=headers
        )
        
        assert response.status_code == 200
        data = response.json()
        
        # Expected: 5000mcg / 2mL = 2500mcg/mL
        expected_concentration = (5.0 * 1000) / 2.0  # 2500
        assert data.get("concentration_mcg_per_ml") == expected_concentration, \
            f"Expected concentration {expected_concentration}, got {data.get('concentration_mcg_per_ml')}"
        
        print(f"Concentration calculated correctly: {expected_concentration} mcg/mL")
        
        # Cleanup
        requests.delete(f"{BASE_URL}/api/vials/{data['id']}", headers=headers)


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
