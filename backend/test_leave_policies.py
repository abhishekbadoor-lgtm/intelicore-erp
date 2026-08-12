import datetime
from database import SessionLocal
import models
import schemas
from routers.employee_router import get_dashboard_summary

def test_leave_policies():
    db = SessionLocal()
    try:
        print("Cleaning up old policy test data if any...")
        old_comp = db.query(models.Company).filter(models.Company.name == "Policy Test Corp").first()
        if old_comp:
            # Delete leaves, attendance, employees, users, company
            db.query(models.Leave).filter(models.Leave.company_id == old_comp.id).delete()
            db.query(models.Attendance).filter(models.Attendance.company_id == old_comp.id).delete()
            db.query(models.Employee).filter(models.Employee.company_id == old_comp.id).delete()
            db.query(models.User).filter(models.User.company_id == old_comp.id).delete()
            db.query(models.Company).filter(models.Company.id == old_comp.id).delete()
            db.commit()
            print("Old test data cleaned up.")

        # 1. Create a test company with leave policies
        print("\nCreating test company...")
        test_company = models.Company(
            name="Policy Test Corp",
            email="hr@policytest.com",
            timezone="UTC",
            is_active=True,
            onboarding_completed=True,
            leave_days_casual=10,
            leave_days_sick=8,
            leave_days_annual=15,
            working_hours_required=8
        )
        db.add(test_company)
        db.commit()
        db.refresh(test_company)
        print(f"Company created: ID={test_company.id}, casual={test_company.leave_days_casual}, required={test_company.working_hours_required}")

        # 2. Create an employee and a user
        print("\nCreating employee and user...")
        test_user = models.User(
            name="Test Employee",
            email="employee@policytest.com",
            password_hash="fakehash",
            role="Employee",
            company_id=test_company.id
        )
        db.add(test_user)
        db.commit()
        db.refresh(test_user)

        test_employee = models.Employee(
            company_id=test_company.id,
            user_id=test_user.id,
            name="Test Employee",
            employee_code="EMP_TEST",
            designation="Tester",
            is_active=True
        )
        db.add(test_employee)
        db.commit()
        db.refresh(test_employee)

        # Connect user employee backpop
        test_user.employee = test_employee
        db.commit()

        # 3. Fetch default dashboard summary (no attendance, no leaves)
        print("\nChecking baseline dashboard summary...")
        summary = get_dashboard_summary(db=db, current_user=test_user)
        print("Baseline summary:", summary)
        assert summary["leave_balance"] == 33  # 10 + 8 + 15 = 33
        assert summary["casual_balance"] == 10
        assert summary["sick_balance"] == 8
        assert summary["annual_balance"] == 15
        assert summary["automatic_cuts"] == 0
        assert summary["total_deficit_hours"] == 0.0
        assert summary["working_hours_required"] == 8.0

        # 4. Add approved leaves: 1 casual, 2 sick, 3 annual
        print("\nAdding approved leaves...")
        # 1 casual leave (start=today, end=today -> 1 day)
        today = datetime.date.today()
        l_casual = models.Leave(
            company_id=test_company.id,
            employee_id=test_employee.id,
            leave_type="Casual",
            start_date=today,
            end_date=today,
            status="Approved"
        )
        # 2 sick leaves
        l_sick = models.Leave(
            company_id=test_company.id,
            employee_id=test_employee.id,
            leave_type="Sick / Medical",
            start_date=today + datetime.timedelta(days=1),
            end_date=today + datetime.timedelta(days=2),
            status="Approved"
        )
        # 3 annual leaves
        l_annual = models.Leave(
            company_id=test_company.id,
            employee_id=test_employee.id,
            leave_type="Annual Vacation",
            start_date=today + datetime.timedelta(days=3),
            end_date=today + datetime.timedelta(days=5),
            status="Approved"
        )
        db.add_all([l_casual, l_sick, l_annual])
        db.commit()

        print("Checking dashboard summary after approved leaves...")
        summary = get_dashboard_summary(db=db, current_user=test_user)
        print("Summary after leaves:", summary)
        assert summary["casual_balance"] == 9  # 10 - 1 = 9
        assert summary["sick_balance"] == 6    # 8 - 2 = 6
        assert summary["annual_balance"] == 12  # 15 - 3 = 12
        assert summary["leave_balance"] == 27  # 9 + 6 + 12 = 27

        # 5. Simulate attendance deficit
        # Required hours: 8
        # Day 1: check_in=9am, check_out=3pm -> 6 hours (2 hours deficit)
        # Day 2: check_in=9am, check_out=3pm -> 6 hours (2 hours deficit)
        # Day 3: check_in=9am, check_out=3pm -> 6 hours (2 hours deficit)
        # Day 4: check_in=9am, check_out=3pm -> 6 hours (2 hours deficit)
        # Total deficit: 8 hours. Auto cut: 8 // 8 = 1 day
        print("\nAdding attendance records with deficits (4 days, 2 hours deficit each)...")
        records = []
        for i in range(4):
            date_val = today - datetime.timedelta(days=i+10)
            records.append(models.Attendance(
                company_id=test_company.id,
                employee_id=test_employee.id,
                date=date_val,
                check_in=datetime.datetime.combine(date_val, datetime.time(9, 0)),
                check_out=datetime.datetime.combine(date_val, datetime.time(15, 0)),
                status="Present"
            ))
        db.add_all(records)
        db.commit()

        print("Checking dashboard summary after deficit...")
        summary = get_dashboard_summary(db=db, current_user=test_user)
        print("Summary after deficit:", summary)
        assert summary["total_deficit_hours"] == 8.0
        assert summary["automatic_cuts"] == 1
        assert summary["casual_balance"] == 8  # 10 - 1 (approved) - 1 (auto cut) = 8
        assert summary["leave_balance"] == 26  # 8 (casual) + 6 (sick) + 12 (annual) = 26

        # 6. Change company settings: change required working hours to 6
        # Deficit is now (6 - 6) * 4 = 0 hours. Auto cut: 0
        print("\nChanging required hours policy to 6 hours...")
        test_company.working_hours_required = 6
        db.commit()

        summary = get_dashboard_summary(db=db, current_user=test_user)
        print("Summary with 6 hrs required:", summary)
        assert summary["total_deficit_hours"] == 0.0
        assert summary["automatic_cuts"] == 0
        assert summary["casual_balance"] == 9  # 10 - 1 (approved) - 0 = 9

        # Clean up
        print("\nCleaning up policy test data...")
        db.query(models.Leave).filter(models.Leave.company_id == test_company.id).delete()
        db.query(models.Attendance).filter(models.Attendance.company_id == test_company.id).delete()
        db.query(models.Employee).filter(models.Employee.company_id == test_company.id).delete()
        db.query(models.User).filter(models.User.company_id == test_company.id).delete()
        db.query(models.Company).filter(models.Company.id == test_company.id).delete()
        db.commit()

        print("\nSuccess! All leave policy settings and auto-cut verification tests passed!")
    except Exception as e:
        import traceback
        traceback.print_exc()
        raise e
    finally:
        db.close()

if __name__ == "__main__":
    test_leave_policies()
