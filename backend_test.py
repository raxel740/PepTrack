#!/usr/bin/env python3
"""
PepTrack Backend API Test Suite
Tests all backend endpoints with authentication flow
"""

import requests
import json
from datetime import datetime
import uuid
import sys

# Backend URL from environment
BACKEND_URL = "https://dose-tracker-staging.preview.emergentagent.com"
API_BASE = f"{BACKEND_URL}/api"

class Colors:
    GREEN = '\033[92m'
    RED = '\033[91m'
    YELLOW = '\033[93m'
    BLUE = '\033[94m'
    MAGENTA = '\033[95m'
    CYAN = '\033[96m'
    ENDC = '\033[0m'
    BOLD = '\033[1m'

def log_info(message):
    print(f"{Colors.CYAN}ℹ {message}{Colors.ENDC}")

def log_success(message):
    print(f"{Colors.GREEN}✓ {message}{Colors.ENDC}")

def log_error(message):
    print(f"{Colors.RED}✗ {message}{Colors.ENDC}")

def log_warning(message):
    print(f"{Colors.YELLOW}⚠ {message}{Colors.ENDC}")

def log_test_header(test_name):
    print(f"\n{Colors.BOLD}{Colors.MAGENTA}=== {test_name} ==={Colors.ENDC}")

class PepTrackTester:
    def __init__(self):
        self.session = requests.Session()
        self.auth_token = None
        self.user_id = None
        self.protocol_id = None
        self.dose_id = None
        
        # Test results tracking
        self.results = {
            "auth": {"total": 0, "passed": 0, "failed": 0},
            "peptides": {"total": 0, "passed": 0, "failed": 0},
            "protocols": {"total": 0, "passed": 0, "failed": 0},
            "doses": {"total": 0, "passed": 0, "failed": 0},
            "dashboard": {"total": 0, "passed": 0, "failed": 0},
            "friends": {"total": 0, "passed": 0, "failed": 0},
            "motivations": {"total": 0, "passed": 0, "failed": 0},
            "leaderboard": {"total": 0, "passed": 0, "failed": 0}
        }
        
    def record_test(self, category, passed=True):
        self.results[category]["total"] += 1
        if passed:
            self.results[category]["passed"] += 1
        else:
            self.results[category]["failed"] += 1

    def make_request(self, method, endpoint, data=None, auth=True, expected_status=None):
        """Make HTTP request with optional authentication"""
        url = f"{API_BASE}{endpoint}"
        headers = {'Content-Type': 'application/json'}
        
        if auth and self.auth_token:
            headers['Authorization'] = f'Bearer {self.auth_token}'
            
        try:
            if method == 'GET':
                response = self.session.get(url, headers=headers)
            elif method == 'POST':
                response = self.session.post(url, headers=headers, json=data)
            elif method == 'PUT':
                response = self.session.put(url, headers=headers, json=data)
            elif method == 'DELETE':
                response = self.session.delete(url, headers=headers)
            else:
                raise ValueError(f"Unsupported method: {method}")
                
            log_info(f"{method} {endpoint} -> {response.status_code}")
            
            if expected_status and response.status_code != expected_status:
                log_error(f"Expected status {expected_status}, got {response.status_code}")
                if response.text:
                    log_error(f"Response: {response.text}")
                return None
                
            if response.status_code >= 400:
                log_error(f"Request failed: {response.text}")
                return None
                
            return response.json() if response.text else {}
            
        except requests.exceptions.RequestException as e:
            log_error(f"Request failed: {e}")
            return None
        except json.JSONDecodeError as e:
            log_error(f"Invalid JSON response: {e}")
            return None

    def test_health_check(self):
        """Test basic API health"""
        log_test_header("Health Check")
        
        response = self.make_request('GET', '/', auth=False)
        if response and 'PepTrack API' in response.get('message', ''):
            log_success("API is responding")
            return True
        else:
            log_error("API health check failed")
            return False

    def test_authentication(self):
        """Test authentication endpoints"""
        log_test_header("Authentication Tests")
        
        # Test user registration
        user_data = {
            "email": "test@example.com",
            "password": "password123",
            "display_name": "Test User"
        }
        
        response = self.make_request('POST', '/auth/register', user_data, auth=False)
        self.record_test("auth", response is not None)
        
        if response:
            self.auth_token = response.get('access_token')
            self.user_id = response.get('user', {}).get('id')
            log_success(f"Registration successful - User ID: {self.user_id}")
        else:
            # Try login with existing user
            log_info("Registration failed, trying login...")
            login_data = {
                "email": "test@example.com",
                "password": "password123"
            }
            
            response = self.make_request('POST', '/auth/login', login_data, auth=False)
            self.record_test("auth", response is not None)
            
            if response:
                self.auth_token = response.get('access_token')
                self.user_id = response.get('user', {}).get('id')
                log_success(f"Login successful - User ID: {self.user_id}")
            else:
                log_error("Both registration and login failed")
                return False

        # Test get current user
        if self.auth_token:
            response = self.make_request('GET', '/auth/me')
            self.record_test("auth", response is not None and 'id' in response)
            
            if response and 'id' in response:
                log_success("Get current user successful")
            else:
                log_error("Get current user failed")
                
        return self.auth_token is not None

    def test_peptides(self):
        """Test peptide database endpoints"""
        log_test_header("Peptide Database Tests")
        
        # Get all peptides
        response = self.make_request('GET', '/peptides', auth=False)
        self.record_test("peptides", response is not None)
        
        if response:
            peptide_count = len(response)
            log_success(f"Retrieved {peptide_count} peptides")
            
            if peptide_count == 12:
                log_success("Correct number of peptides (12) found")
            else:
                log_warning(f"Expected 12 peptides, found {peptide_count}")
                
            # Test individual peptide lookup if any exist
            if peptide_count > 0:
                peptide_id = response[0]['id']
                single_response = self.make_request('GET', f'/peptides/{peptide_id}', auth=False)
                self.record_test("peptides", single_response is not None)
                
                if single_response:
                    log_success("Individual peptide lookup successful")
                else:
                    log_error("Individual peptide lookup failed")
        else:
            log_error("Failed to retrieve peptides")
            
        return response is not None

    def test_protocols(self):
        """Test protocol CRUD operations"""
        log_test_header("Protocol Tests")
        
        if not self.auth_token:
            log_error("No auth token available for protocol tests")
            return False

        # Get initial protocol list
        response = self.make_request('GET', '/protocols')
        self.record_test("protocols", response is not None)
        initial_count = len(response) if response else 0
        log_info(f"Initial protocol count: {initial_count}")

        # Create a protocol
        protocol_data = {
            "name": "Morning Stack",
            "peptides": [{
                "peptide_id": str(uuid.uuid4()),
                "peptide_name": "BPC-157",
                "dose_mcg": 250,
                "schedule_type": "daily",
                "reminder_time": "08:00"
            }]
        }
        
        response = self.make_request('POST', '/protocols', protocol_data)
        self.record_test("protocols", response is not None)
        
        if response:
            self.protocol_id = response.get('id')
            log_success(f"Protocol created - ID: {self.protocol_id}")
        else:
            log_error("Protocol creation failed")
            return False

        # Get protocols again to verify creation
        response = self.make_request('GET', '/protocols')
        self.record_test("protocols", response is not None)
        
        if response:
            new_count = len(response)
            if new_count == initial_count + 1:
                log_success("Protocol list updated correctly")
            else:
                log_warning(f"Expected {initial_count + 1} protocols, found {new_count}")

        # Toggle protocol active status
        if self.protocol_id:
            response = self.make_request('PUT', f'/protocols/{self.protocol_id}/toggle')
            self.record_test("protocols", response is not None)
            
            if response:
                is_active = response.get('is_active')
                log_success(f"Protocol toggled - Active: {is_active}")
            else:
                log_error("Protocol toggle failed")

        # Update protocol
        if self.protocol_id:
            update_data = {
                "name": "Updated Morning Stack",
                "peptides": protocol_data["peptides"]
            }
            response = self.make_request('PUT', f'/protocols/{self.protocol_id}', update_data)
            self.record_test("protocols", response is not None)
            
            if response:
                log_success("Protocol updated successfully")
            else:
                log_error("Protocol update failed")

        return True

    def test_doses(self):
        """Test dose logging endpoints"""
        log_test_header("Dose Logging Tests")
        
        if not self.auth_token or not self.protocol_id:
            log_error("No auth token or protocol ID available for dose tests")
            return False

        # Get initial dose list
        response = self.make_request('GET', '/doses')
        self.record_test("doses", response is not None)
        initial_count = len(response) if response else 0
        log_info(f"Initial dose count: {initial_count}")

        # Log a dose
        dose_data = {
            "protocol_id": self.protocol_id,
            "peptide_id": str(uuid.uuid4()),
            "peptide_name": "BPC-157",
            "dose_mcg": 250
        }
        
        response = self.make_request('POST', '/doses', dose_data)
        self.record_test("doses", response is not None)
        
        if response:
            self.dose_id = response.get('id')
            log_success(f"Dose logged - ID: {self.dose_id}")
        else:
            log_error("Dose logging failed")
            return False

        # Get doses again to verify logging
        response = self.make_request('GET', '/doses')
        self.record_test("doses", response is not None)
        
        if response:
            new_count = len(response)
            if new_count == initial_count + 1:
                log_success("Dose list updated correctly")
            else:
                log_warning(f"Expected {initial_count + 1} doses, found {new_count}")

        return True

    def test_dashboard(self):
        """Test dashboard endpoint"""
        log_test_header("Dashboard Tests")
        
        if not self.auth_token:
            log_error("No auth token available for dashboard tests")
            return False

        response = self.make_request('GET', '/dashboard')
        self.record_test("dashboard", response is not None)
        
        if response:
            user_data = response.get('user')
            scheduled_today = response.get('scheduled_today', [])
            completed_today = response.get('completed_today', 0)
            total_today = response.get('total_today', 0)
            
            log_success("Dashboard data retrieved")
            log_info(f"Scheduled today: {len(scheduled_today)}")
            log_info(f"Completed today: {completed_today}")
            log_info(f"Total today: {total_today}")
            
            if user_data and 'id' in user_data:
                log_success("User data included in dashboard")
            else:
                log_warning("User data missing from dashboard")
                
            return True
        else:
            log_error("Dashboard request failed")
            return False

    def test_friends_system(self):
        """Test friends and social features"""
        log_test_header("Friends System Tests")
        
        if not self.auth_token:
            log_error("No auth token available for friends tests")
            return False

        # Get friends list
        response = self.make_request('GET', '/friends')
        self.record_test("friends", response is not None)
        
        if response:
            friends_count = len(response)
            log_success(f"Retrieved friends list - Count: {friends_count}")
        else:
            log_error("Failed to retrieve friends list")

        # Get friend requests
        response = self.make_request('GET', '/friends/requests')
        self.record_test("friends", response is not None)
        
        if response:
            requests_count = len(response)
            log_success(f"Retrieved friend requests - Count: {requests_count}")
        else:
            log_error("Failed to retrieve friend requests")

        # Search users
        response = self.make_request('GET', '/users/search/test')
        self.record_test("friends", response is not None)
        
        if response:
            users_count = len(response)
            log_success(f"User search successful - Found: {users_count}")
        else:
            log_error("User search failed")

        return True

    def test_motivations(self):
        """Test motivations system"""
        log_test_header("Motivations Tests")
        
        if not self.auth_token:
            log_error("No auth token available for motivations tests")
            return False

        # Get received motivations
        response = self.make_request('GET', '/motivations/received')
        self.record_test("motivations", response is not None)
        
        if response:
            count = response.get('count_this_week', 0)
            motivations = response.get('motivations', [])
            log_success(f"Retrieved motivations - Count this week: {count}")
        else:
            log_error("Failed to retrieve motivations")

        return True

    def test_leaderboard(self):
        """Test leaderboard endpoint"""
        log_test_header("Leaderboard Tests")
        
        if not self.auth_token:
            log_error("No auth token available for leaderboard tests")
            return False

        response = self.make_request('GET', '/leaderboard')
        self.record_test("leaderboard", response is not None)
        
        if response:
            streak_board = response.get('streak_leaderboard', [])
            adherence_board = response.get('adherence_leaderboard', [])
            
            log_success("Leaderboard data retrieved")
            log_info(f"Streak leaderboard entries: {len(streak_board)}")
            log_info(f"Adherence leaderboard entries: {len(adherence_board)}")
        else:
            log_error("Failed to retrieve leaderboard")

        return True

    def cleanup(self):
        """Clean up test data"""
        log_test_header("Cleanup")
        
        if not self.auth_token:
            return

        # Delete created dose
        if self.dose_id:
            response = self.make_request('DELETE', f'/doses/{self.dose_id}')
            if response:
                log_success("Test dose deleted")
            else:
                log_warning("Failed to delete test dose")

        # Delete created protocol
        if self.protocol_id:
            response = self.make_request('DELETE', f'/protocols/{self.protocol_id}')
            if response:
                log_success("Test protocol deleted")
            else:
                log_warning("Failed to delete test protocol")

    def print_summary(self):
        """Print test results summary"""
        log_test_header("Test Summary")
        
        total_tests = sum(cat["total"] for cat in self.results.values())
        total_passed = sum(cat["passed"] for cat in self.results.values())
        total_failed = sum(cat["failed"] for cat in self.results.values())
        
        for category, result in self.results.items():
            if result["total"] > 0:
                status = f"{result['passed']}/{result['total']} passed"
                if result["failed"] > 0:
                    print(f"{Colors.YELLOW}{category.upper()}: {status}{Colors.ENDC}")
                else:
                    print(f"{Colors.GREEN}{category.upper()}: {status}{Colors.ENDC}")
        
        print(f"\n{Colors.BOLD}OVERALL: {total_passed}/{total_tests} tests passed{Colors.ENDC}")
        
        if total_failed > 0:
            print(f"{Colors.RED}{total_failed} tests failed{Colors.ENDC}")
            return False
        else:
            print(f"{Colors.GREEN}All tests passed!{Colors.ENDC}")
            return True

    def run_all_tests(self):
        """Run complete test suite"""
        print(f"{Colors.BOLD}{Colors.BLUE}")
        print("=" * 60)
        print("     PepTrack Backend API Test Suite")
        print("=" * 60)
        print(f"{Colors.ENDC}")
        
        log_info(f"Testing against: {API_BASE}")
        
        try:
            # Core functionality tests (high priority)
            if not self.test_health_check():
                log_error("Health check failed - aborting tests")
                return False
                
            if not self.test_authentication():
                log_error("Authentication failed - aborting tests")
                return False
                
            self.test_peptides()
            self.test_protocols()
            self.test_doses()
            self.test_dashboard()
            
            # Social features tests (lower priority)
            self.test_friends_system()
            self.test_motivations()
            self.test_leaderboard()
            
            # Cleanup
            self.cleanup()
            
            # Summary
            success = self.print_summary()
            return success
            
        except Exception as e:
            log_error(f"Unexpected error during testing: {e}")
            return False

def main():
    """Main test execution"""
    tester = PepTrackTester()
    success = tester.run_all_tests()
    
    # Exit with appropriate code
    sys.exit(0 if success else 1)

if __name__ == "__main__":
    main()