import smtplib
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
from flask import current_app

class MailService:
    @staticmethod
    def send_reset_password_email(to_email: str, reset_link: str):
        """Sends a password reset email using smtplib."""
        mail_server = current_app.config.get("MAIL_SERVER")
        mail_port = current_app.config.get("MAIL_PORT")
        mail_username = current_app.config.get("MAIL_USERNAME")
        mail_password = current_app.config.get("MAIL_PASSWORD")
        use_tls = current_app.config.get("MAIL_USE_TLS", True)
        
        if not mail_server or not mail_username or not mail_password:
            current_app.logger.warning("Mail credentials not configured. Mocking email send.")
            current_app.logger.info(f"MOCK EMAIL to {to_email}: {reset_link}")
            return True

        msg = MIMEMultipart()
        msg['From'] = mail_username
        msg['To'] = to_email
        msg['Subject'] = "Password Reset Request - Knowledge Base"

        html_content = f"""
        <html>
            <body style="font-family: Arial, sans-serif; padding: 20px; color: #333;">
                <h2 style="color: #b91c1c;">Password Reset Request</h2>
                <p>Hello,</p>
                <p>We received a request to reset the password for your account.</p>
                <p>Click the button below to reset your password. This link will expire in 15 minutes.</p>
                <p style="margin: 20px 0;">
                    <a href="{reset_link}" style="background-color: #b91c1c; color: white; padding: 10px 20px; text-decoration: none; border-radius: 5px; font-weight: bold;">
                        Reset Password
                    </a>
                </p>
                <p>If you did not request this reset, please ignore this email.</p>
                <p>Best regards,<br>The tibERbu Team</p>
            </body>
        </html>
        """
        msg.attach(MIMEText(html_content, 'html'))

        try:
            with smtplib.SMTP(mail_server, mail_port) as server:
                if use_tls:
                    server.starttls()
                server.login(mail_username, mail_password)
                server.send_message(msg)
            current_app.logger.info(f"Password reset email sent to {to_email}")
            return True
        except Exception as e:
            current_app.logger.error(f"Failed to send email to {to_email}: {str(e)}")
            return False
