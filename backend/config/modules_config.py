import json
import os

FREE_MODULES = ["hr_management", "document_vault"]

# Location of modules config JSON
JSON_PATH = os.path.join(os.path.dirname(__file__), "modules_config.json")

def load_paid_modules():
    if not os.path.exists(JSON_PATH):
        return {
            "finance_payroll": {
                "name": "Finance & Payroll",
                "description": "Payroll processing, expense tracking, and financial reporting",
                "price_monthly": 999,
                "price_yearly": 9990,
                "icon": "💰",
                "category": "Finance"
            },
            "inventory_control": {
                "name": "Inventory Control",
                "description": "Stock management, products, and warehouse tracking",
                "price_monthly": 799,
                "price_yearly": 7990,
                "icon": "📦",
                "category": "Operations"
            },
            "sales_orders": {
                "name": "Sales & Orders",
                "description": "Order management, billing, and customer management",
                "price_monthly": 799,
                "price_yearly": 7990,
                "icon": "🛒",
                "category": "Operations"
            },
            "project_management": {
                "name": "Project Management",
                "description": "Project tracking, task assignments, and team collaboration",
                "price_monthly": 699,
                "price_yearly": 6990,
                "icon": "📋",
                "category": "Productivity"
            },
            "communication": {
                "name": "Communication",
                "description": "Internal chat, announcements, and team messaging",
                "price_monthly": 499,
                "price_yearly": 4990,
                "icon": "💬",
                "category": "Productivity"
            },
            "ai_insights": {
                "name": "AI Insights",
                "description": "Performance analytics, demand forecasting, and anomaly detection",
                "price_monthly": 1499,
                "price_yearly": 14990,
                "icon": "🤖",
                "category": "Intelligence"
            },
            "education_module": {
                "name": "Education Module",
                "description": "School and college management, students, exams, and fees",
                "price_monthly": 1299,
                "price_yearly": 12990,
                "icon": "🎓",
                "category": "Vertical"
            },
            "manufacturing_module": {
                "name": "Manufacturing Module",
                "description": "Production lines, supply chain, and quality control",
                "price_monthly": 1299,
                "price_yearly": 12990,
                "icon": "🏭",
                "category": "Vertical"
            },
            "healthcare_module": {
                "name": "Healthcare Module",
                "description": "Patient records, appointments, and billing",
                "price_monthly": 1299,
                "price_yearly": 12990,
                "icon": "🏥",
                "category": "Vertical"
            }
        }
    try:
        with open(JSON_PATH, "r", encoding="utf-8") as f:
            return json.load(f)
    except Exception as e:
        print("Error loading subscription modules config", e)
        return {}

PAID_MODULES = load_paid_modules()

def save_paid_modules(new_config):
    global PAID_MODULES
    try:
        with open(JSON_PATH, "w", encoding="utf-8") as f:
            json.dump(new_config, f, indent=2)
        # Modify the dictionary object in place to update other components' references
        PAID_MODULES.clear()
        PAID_MODULES.update(new_config)
    except Exception as e:
        print("Error saving subscription modules config", e)
        raise e
