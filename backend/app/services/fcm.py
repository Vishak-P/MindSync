import logging
import json
from backend.app.core.config import settings

logger = logging.getLogger(__name__)

firebase_initialized = False

try:
    if settings.FIREBASE_CREDENTIALS_JSON:
        import firebase_admin
        from firebase_admin import credentials, messaging
        
        cred_dict = json.loads(settings.FIREBASE_CREDENTIALS_JSON)
        cred = credentials.Certificate(cred_dict)
        firebase_admin.initialize_app(cred)
        firebase_initialized = True
        logger.info("Firebase Admin SDK initialized successfully.")
except Exception as e:
    logger.warning(f"Could not initialize Firebase Admin SDK: {e}. Falling back to mock push notifications.")

async def send_push_notification(user_id: str, title: str, body: str, data: dict = None) -> bool:
    """
    Dispatches a push notification to a user topic or device token.
    If Firebase credentials are not set, it acts as a functional log sink.
    """
    logger.info(f"[PUSH NOTIFICATION] User: {user_id} | Title: {title} | Body: {body} | Extra Data: {data}")
    
    if not firebase_initialized:
        return True
        
    try:
        from firebase_admin import messaging
        # Send notification to user topic (mobile app will subscribe to topic 'user_<user_id>')
        message = messaging.Message(
            notification=messaging.Notification(
                title=title,
                body=body,
            ),
            data=data or {},
            topic=f"user_{user_id}"
        )
        response = messaging.send(message)
        logger.info(f"FCM Message Sent successfully: {response}")
        return True
    except Exception as e:
        logger.error(f"FCM Push failed: {e}")
        return False

async def send_behavioral_alert(device_token: str, title: str, body: str) -> bool:
    """
    Sends a high-priority push notification directly to a specific device token using FCM.
    """
    logger.info(f"[BEHAVIORAL ALERT] Token: {device_token} | Title: {title} | Body: {body}")
    
    if not firebase_initialized:
        logger.warning("Firebase not initialized. Behavioral alert logged in mockup mode.")
        return True
        
    try:
        from firebase_admin import messaging
        from fastapi.concurrency import run_in_threadpool
        
        # Build message targeted to the specific device token
        message = messaging.Message(
            notification=messaging.Notification(
                title=title,
                body=body,
            ),
            token=device_token,
            android=messaging.AndroidConfig(
                priority="high",
                notification=messaging.AndroidNotification(
                    sound="default",
                    click_action="OPEN_DASHBOARD"
                )
            ),
            apns=messaging.APNSConfig(
                payload=messaging.APNSPayload(
                    aps=messaging.Aps(sound="default")
                )
            )
        )
        # Send message non-blockingly via run_in_threadpool
        response = await run_in_threadpool(messaging.send, message)
        logger.info(f"FCM Direct behavioral alert sent successfully: {response}")
        return True
    except Exception as e:
        logger.error(f"FCM Direct behavioral alert failed: {e}")
        return False
