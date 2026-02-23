#!/usr/bin/env python3
"""
PepTrack High Priority Endpoint Tests
Focused testing on the endpoints mentioned in the review request
"""

import requests
import json
import uuid

# Backend URL from environment
BACKEND_URL = "https://dose-tracker-staging-1.preview.emergentagent.com"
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

def log_test_header(test_name):
    print(f"\n{Colors.BOLD}{Colors.MAGENTA}=== {test_name} ==={Colors.ENDC}")

def make_request(method, endpoint, data=None, headers=None):
    """Make HTTP request and return response"""
    url = f"{API_BASE}{endpoint}"
    if headers is None:
        headers = {'Content-Type': 'application/json'}
        
    try:
        if method == 'GET':
            response = requests.get(url, headers=headers)
        elif method == 'POST':
            response = requests.post(url, headers=headers, json=data)
        elif method == 'PUT':
            response = requests.put(url, headers=headers, json=data)
        elif method == 'DELETE':
            response = requests.delete(url, headers=headers)
        
        print(f"  {method} {endpoint} → {response.status_code}")
        
        if response.status_code >= 400:
            print(f"  Error: {response.text}")
            return None
            
        return response.json() if response.text else {}
        
    except Exception as e:
        print(f"  Exception: {e}")
        return None

def main():
    """Test high priority PepTrack endpoints"""
    print(f"{Colors.BOLD}{Colors.BLUE}")
    print("=" * 60)
    print("  PepTrack High Priority Endpoint Tests")
    print("=" * 60)
    print(f"{Colors.ENDC}")
    
    results = {"passed": 0, "failed": 0, "errors": []}
    auth_token = None
    protocol_id = None
    
    # === AUTHENTICATION TESTS ===
    log_test_header("Authentication")
    
    # 1. POST /api/auth/login
    login_data = {"email": "test@example.com", "password": "password123"}
    response = make_request('POST', '/auth/login', login_data)
    
    if response and 'access_token' in response:
        auth_token = response['access_token']
        user_id = response.get('user', {}).get('id')
        log_success(f"✓ LOGIN successful - User ID: {user_id}")
        results["passed"] += 1
    else:
        log_error("✗ LOGIN failed")
        results["failed"] += 1
        results["errors"].append("Authentication login failed")
    
    # 2. GET /api/auth/me
    if auth_token:
        headers = {'Authorization': f'Bearer {auth_token}', 'Content-Type': 'application/json'}
        response = make_request('GET', '/auth/me', headers=headers)
        
        if response and 'id' in response:
            log_success(f"✓ GET CURRENT USER successful - Display name: {response.get('display_name')}")
            results["passed"] += 1
        else:
            log_error("✗ GET CURRENT USER failed")
            results["failed"] += 1
            results["errors"].append("Get current user failed")
    else:
        log_error("✗ GET CURRENT USER skipped (no token)")
        results["failed"] += 1
        results["errors"].append("No auth token for user retrieval")
    
    # === PEPTIDES TESTS ===
    log_test_header("Peptides (no auth needed)")
    
    # 1. GET /api/peptides
    response = make_request('GET', '/peptides')
    
    if response and isinstance(response, list):
        peptide_count = len(response)
        if peptide_count == 12:
            log_success(f"✓ PEPTIDES LIST successful - Found {peptide_count} peptides (correct count)")
            results["passed"] += 1
        else:
            log_error(f"✗ PEPTIDES LIST incorrect count - Found {peptide_count}, expected 12")
            results["failed"] += 1
            results["errors"].append(f"Peptide count mismatch: {peptide_count}/12")
    else:
        log_error("✗ PEPTIDES LIST failed")
        results["failed"] += 1
        results["errors"].append("Peptides list retrieval failed")
    
    if not auth_token:
        print(f"\n{Colors.RED}Stopping tests - no authentication token{Colors.ENDC}")
        return False
    
    # === PROTOCOLS TESTS ===
    log_test_header("Protocols (needs auth)")
    
    headers = {'Authorization': f'Bearer {auth_token}', 'Content-Type': 'application/json'}
    
    # 1. POST /api/protocols - Create protocol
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
    
    response = make_request('POST', '/protocols', protocol_data, headers)
    
    if response and 'id' in response:
        protocol_id = response['id']
        log_success(f"✓ CREATE PROTOCOL successful - ID: {protocol_id}")
        results["passed"] += 1
    else:
        log_error("✗ CREATE PROTOCOL failed")
        results["failed"] += 1
        results["errors"].append("Protocol creation failed")
    
    # 2. GET /api/protocols - List all protocols
    response = make_request('GET', '/protocols', headers=headers)
    
    if response and isinstance(response, list):
        protocol_count = len(response)
        log_success(f"✓ LIST PROTOCOLS successful - Found {protocol_count} protocols")
        results["passed"] += 1
    else:
        log_error("✗ LIST PROTOCOLS failed")
        results["failed"] += 1
        results["errors"].append("Protocol listing failed")
    
    # 3. PUT /api/protocols/{id}/toggle - Toggle protocol active status  
    if protocol_id:
        response = make_request('PUT', f'/protocols/{protocol_id}/toggle', headers=headers)
        
        if response and 'is_active' in response:
            is_active = response['is_active']
            log_success(f"✓ TOGGLE PROTOCOL successful - Active: {is_active}")
            results["passed"] += 1
        else:
            log_error("✗ TOGGLE PROTOCOL failed")
            results["failed"] += 1
            results["errors"].append("Protocol toggle failed")
    
    # === DOSES TESTS ===
    log_test_header("Doses (needs auth)")
    
    # 1. POST /api/doses - Log a dose
    if protocol_id:
        dose_data = {
            "protocol_id": protocol_id,
            "peptide_id": str(uuid.uuid4()),
            "peptide_name": "BPC-157",
            "dose_mcg": 250
        }
        
        response = make_request('POST', '/doses', dose_data, headers)
        
        if response and 'id' in response:
            dose_id = response['id']
            log_success(f"✓ LOG DOSE successful - ID: {dose_id}")
            results["passed"] += 1
        else:
            log_error("✗ LOG DOSE failed")
            results["failed"] += 1
            results["errors"].append("Dose logging failed")
    else:
        log_error("✗ LOG DOSE skipped (no protocol)")
        results["failed"] += 1
        results["errors"].append("No protocol for dose logging")
    
    # 2. GET /api/doses - Get all doses
    response = make_request('GET', '/doses', headers=headers)
    
    if response and isinstance(response, list):
        dose_count = len(response)
        log_success(f"✓ GET DOSES successful - Found {dose_count} doses")
        results["passed"] += 1
    else:
        log_error("✗ GET DOSES failed")
        results["failed"] += 1
        results["errors"].append("Dose retrieval failed")
    
    # === DASHBOARD TESTS ===
    log_test_header("Dashboard (needs auth)")
    
    # 1. GET /api/dashboard - Get dashboard data
    response = make_request('GET', '/dashboard', headers=headers)
    
    if response and 'user' in response and 'scheduled_today' in response:
        user_data = response['user']
        scheduled = response['scheduled_today']
        completed = response.get('completed_today', 0)
        total = response.get('total_today', 0)
        
        log_success(f"✓ DASHBOARD successful - User: {user_data.get('display_name')}")
        log_info(f"  Today: {completed}/{total} completed, {len(scheduled)} scheduled")
        results["passed"] += 1
    else:
        log_error("✗ DASHBOARD failed")
        results["failed"] += 1
        results["errors"].append("Dashboard data retrieval failed")
    
    # === CLEANUP ===
    log_test_header("Cleanup")
    
    if protocol_id:
        # 4. DELETE /api/protocols/{id} - Delete protocol
        response = make_request('DELETE', f'/protocols/{protocol_id}', headers=headers)
        
        if response and response.get('success'):
            log_success("✓ DELETE PROTOCOL successful")
            results["passed"] += 1
        else:
            log_error("✗ DELETE PROTOCOL failed")
            results["failed"] += 1
            results["errors"].append("Protocol deletion failed")
    
    # === SUMMARY ===
    log_test_header("Summary")
    
    total_tests = results["passed"] + results["failed"]
    pass_rate = (results["passed"] / total_tests * 100) if total_tests > 0 else 0
    
    print(f"{Colors.BOLD}RESULTS:{Colors.ENDC}")
    print(f"  Passed: {Colors.GREEN}{results['passed']}{Colors.ENDC}")
    print(f"  Failed: {Colors.RED}{results['failed']}{Colors.ENDC}")
    print(f"  Total:  {total_tests}")
    print(f"  Rate:   {pass_rate:.1f}%")
    
    if results["errors"]:
        print(f"\n{Colors.RED}ISSUES FOUND:{Colors.ENDC}")
        for i, error in enumerate(results["errors"], 1):
            print(f"  {i}. {error}")
    
    success = results["failed"] == 0
    
    if success:
        print(f"\n{Colors.GREEN}🎉 All high priority endpoints working correctly!{Colors.ENDC}")
    else:
        print(f"\n{Colors.YELLOW}⚠ Some endpoints need attention{Colors.ENDC}")
    
    return success

if __name__ == "__main__":
    success = main()
    exit(0 if success else 1)