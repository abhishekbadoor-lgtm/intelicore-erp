import smtplib
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
import os

def load_dotenv_custom(dotenv_path=".env"):
    if os.path.exists(dotenv_path):
        with open(dotenv_path, "r") as f:
            for line in f:
                line = line.strip()
                if line and not line.startswith("#"):
                    parts = line.split("=", 1)
                    if len(parts) == 2:
                        key, val = parts
                        os.environ[key.strip()] = val.strip()

# Load environment variables from backend/.env if present
load_dotenv_custom(os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".env")))

def send_otp_email(to_email: str, code: str) -> bool:
    smtp_server = os.environ.get("SMTP_SERVER", "smtp.gmail.com")
    smtp_port = int(os.environ.get("SMTP_PORT", 587))
    smtp_user = os.environ.get("SMTP_USER", "your-email@gmail.com")
    smtp_password = os.environ.get("SMTP_PASSWORD", "your-app-password")

    if not smtp_user or smtp_user == "your-email@gmail.com" or not smtp_password:
        print("SMTP Credentials not set or default. Logging OTP to console only.")
        return False

    try:
        # Create message
        msg = MIMEMultipart()
        msg['From'] = smtp_user
        msg['To'] = to_email
        msg['Subject'] = "Intelicore ERP - Password Recovery Verification Code"

        body = f"""
        <html>
        <body style="font-family: Arial, sans-serif; background-color: #f4f4f5; padding: 20px; color: #1f2937;">
            <div style="max-width: 600px; margin: 0 auto; background-color: #ffffff; border-radius: 12px; padding: 40px; box-shadow: 0 4px 6px rgba(0,0,0,0.05); border: 1px solid #e5e7eb;">
                <div style="text-align: center; margin-bottom: 30px;">
                    <h2 style="color: #4f46e5; margin: 0;">Intelicore ERP</h2>
                    <p style="font-size: 14px; color: #6b7280; margin: 5px 0 0 0;">Security Verification Service</p>
                </div>
                <hr style="border: 0; border-top: 1px solid #f3f4f6; margin-bottom: 30px;" />
                <p>Hello,</p>
                <p>You have requested to recover/reset your account credentials for Intelicore ERP.</p>
                <p>Please use the following 6-digit verification code to complete the verification step. This code is valid for 15 minutes.</p>
                
                <div style="text-align: center; margin: 35px 0;">
                    <span style="font-size: 32px; font-weight: 800; letter-spacing: 6px; color: #1e1b4b; background-color: #f3f4f6; padding: 12px 24px; border-radius: 8px; border: 1px solid #e5e7eb; display: inline-block;">
                        {code}
                    </span>
                </div>
                
                <p style="font-size: 13px; color: #6b7280; margin-top: 30px;">If you did not request this code, you can safely ignore this email. Someone may have entered your email address by mistake.</p>
                <hr style="border: 0; border-top: 1px solid #f3f4f6; margin: 30px 0;" />
                <div style="text-align: center; font-size: 11px; color: #9ca3af;">
                    © 2026 Intelicore ERP. Secure Enterprise Identity Protocol.
                </div>
            </div>
        </body>
        </html>
        """
        msg.attach(MIMEText(body, 'html'))

        # Connect and send email
        server = smtplib.SMTP(smtp_server, smtp_port)
        server.starttls()
        server.login(smtp_user, smtp_password)
        server.sendmail(smtp_user, to_email, msg.as_string())
        server.quit()
        print(f"OTP Email successfully sent to {to_email}")
        return True
    except Exception as e:
        print(f"Error sending OTP email: {e}")
        return False
