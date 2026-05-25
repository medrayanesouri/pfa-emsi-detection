import os
import cv2
import numpy as np
import base64
import json
import logging
import shutil
import time
from fastapi import FastAPI, File, UploadFile, WebSocket, WebSocketDisconnect, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import JSONResponse, FileResponse
from pydantic import BaseModel
from yolo_helper import yolo_model, CLASS_NAMES

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("main")

app = FastAPI(
    title="EMSI Object Detection & Recognition API",
    description="Real-time object detection backend running YOLOv8s for EMSI PFA Project",
    version="2.0.0"
)

# Allow CORS for React frontend (standard Vite port is 5173, but we allow all for local dev)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Directories for static uploads & processed files
UPLOAD_DIR = os.path.join(os.path.dirname(__file__), "static")
os.makedirs(UPLOAD_DIR, exist_ok=True)
os.makedirs(os.path.join(os.path.dirname(__file__), "models"), exist_ok=True)

# Mount static directory to serve processed videos and images
app.mount("/static", StaticFiles(directory=UPLOAD_DIR), name="static")

@app.get("/health")
def health_check():
    """Returns the health status and details of the loaded YOLO model."""
    return {
        "status": "healthy",
        "timestamp": time.time(),
        "model": {
            "is_custom": yolo_model.is_custom,
            "name": "emsi_detection/best.pt" if yolo_model.is_custom else "yolov8s.pt (COCO Fallback)",
            "classes": CLASS_NAMES
        }
    }

@app.post("/detect/image")
async def detect_image(file: UploadFile = File(...), conf: float = 0.25):
    """Receives an uploaded image, runs YOLOv8s inference with dynamic confidence threshold, and returns detections."""
    if not file.content_type.startswith("image/"):
        raise HTTPException(status_code=400, detail="Uploaded file is not an image.")

    try:
        contents = await file.read()
        nparr = np.frombuffer(contents, np.uint8)
        img = cv2.imdecode(nparr, cv2.IMREAD_COLOR)

        if img is None:
            raise HTTPException(status_code=400, detail="Failed to decode image.")

        start_time = time.time()
        detections, annotated_img = yolo_model.predict(img, conf_threshold=conf)
        inference_time_ms = int((time.time() - start_time) * 1000)

        # Encode annotated image to base64 JPEG
        _, buffer = cv2.imencode(".jpg", annotated_img)
        img_base64 = base64.b64encode(buffer).decode("utf-8")

        return {
            "filename": file.filename,
            "width": img.shape[1],
            "height": img.shape[0],
            "detections": detections,
            "inference_time_ms": inference_time_ms,
            "annotated_image": f"data:image/jpeg;base64,{img_base64}"
        }

    except Exception as e:
        logger.error(f"Error in /detect/image: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/detect/video")
async def detect_video(file: UploadFile = File(...), conf: float = 0.25):
    """
    Receives an uploaded MP4/AVI video file, processes it frame-by-frame with a custom confidence threshold,
    saves the annotated video to the static folder, and returns processing statistics and the URL.
    """
    if not file.content_type.startswith("video/"):
        raise HTTPException(status_code=400, detail="Uploaded file is not a video.")

    # Unique filenames to avoid race conditions
    file_id = int(time.time())
    input_filename = f"input_{file_id}_{file.filename}"
    output_filename = f"output_{file_id}.mp4"
    
    input_path = os.path.join(UPLOAD_DIR, input_filename)
    output_path = os.path.join(UPLOAD_DIR, output_filename)

    try:
        # Save uploaded file
        with open(input_path, "wb") as buffer:
            shutil.copyfileobj(file.file, buffer)

        # Open video file using OpenCV
        cap = cv2.VideoCapture(input_path)
        if not cap.isOpened():
            raise HTTPException(status_code=400, detail="Could not open video file.")

        # Get video properties
        width = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH))
        height = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
        fps = cap.get(cv2.CAP_PROP_FPS) or 25.0
        total_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))

        # Setup Video Writer
        fourcc = cv2.VideoWriter_fourcc(*'mp4v')
        out = cv2.VideoWriter(output_path, fourcc, fps, (width, height))

        frame_count = 0
        total_inference_time = 0
        
        # Cumulative and frame-level analytics
        global_class_counts = {name: 0 for name in CLASS_NAMES.values()}
        frame_analytics = []

        while cap.isOpened():
            ret, frame = cap.read()
            if not ret:
                break

            start_time = time.time()
            detections, annotated_frame = yolo_model.predict(frame, conf_threshold=conf)
            total_inference_time += (time.time() - start_time)

            # Write frame to video
            out.write(annotated_frame)

            # Record frame detections
            frame_counts = {name: 0 for name in CLASS_NAMES.values()}
            for det in detections:
                frame_counts[det["class_name"]] += 1
            
            # Update global counts with maximum concurrent objects of each class in a single frame
            for name, count in frame_counts.items():
                if count > global_class_counts[name]:
                    global_class_counts[name] = count

            frame_analytics.append({
                "frame": frame_count,
                "timestamp": frame_count / fps,
                "counts": frame_counts
            })

            frame_count += 1
            if frame_count > 1000: # Safety cap to prevent server timeout
                break

        # Release video capture and writer
        cap.release()
        out.release()

        # Clean up original input video
        if os.path.exists(input_path):
            os.remove(input_path)

        avg_inference_time_ms = int((total_inference_time / max(frame_count, 1)) * 1000)

        return {
            "status": "success",
            "video_url": f"/static/{output_filename}",
            "frames_processed": frame_count,
            "fps": fps,
            "average_inference_time_ms": avg_inference_time_ms,
            "global_max_counts": global_class_counts,
            "frame_analytics": frame_analytics
        }

    except Exception as e:
        logger.error(f"Error in /detect/video: {e}")
        if os.path.exists(input_path):
            os.remove(input_path)
        raise HTTPException(status_code=500, detail=str(e))

@app.websocket("/detect/stream")
async def websocket_stream(websocket: WebSocket):
    """
    WebSocket endpoint for real-time webcam video stream.
    Accepts JSON messages containing base64 frames and confidence threshold parameters.
    """
    await websocket.accept()
    logger.info("WebSocket connection established for real-time camera stream.")

    frame_index = 0
    try:
        while True:
            # Receive data from frontend as JSON string or raw text
            data = await websocket.receive_text()
            
            try:
                base64_data = ""
                conf_val = 0.25

                # Check if payload is a JSON object with base64 image and confidence
                if data.strip().startswith("{"):
                    payload = json.loads(data)
                    img_payload = payload.get("image", "")
                    conf_val = float(payload.get("conf", 0.25))

                    if img_payload.startswith("data:image"):
                        header, base64_data = img_payload.split(",", 1)
                    else:
                        base64_data = img_payload
                else:
                    # Direct base64 string fallback
                    if data.startswith("data:image"):
                        header, base64_data = data.split(",", 1)
                    else:
                        base64_data = data

                # Decode base64 bytes to image
                img_bytes = base64.b64decode(base64_data)
                nparr = np.frombuffer(img_bytes, np.uint8)
                frame = cv2.imdecode(nparr, cv2.IMREAD_COLOR)

                if frame is None:
                    await websocket.send_json({"error": "Failed to decode frame."})
                    continue

                # Run inference
                start_time = time.time()
                detections, _ = yolo_model.predict(frame, conf_threshold=conf_val)
                inference_time_ms = int((time.time() - start_time) * 1000)

                # Send back lightweight detection data
                await websocket.send_json({
                    "frame_index": frame_index,
                    "detections": detections,
                    "inference_time_ms": inference_time_ms,
                    "timestamp": time.time()
                })
                
                frame_index += 1

            except Exception as inner_e:
                logger.error(f"Error decoding/processing WebSocket frame: {inner_e}")
                await websocket.send_json({"error": f"Frame error: {str(inner_e)}"})

    except WebSocketDisconnect:
        logger.info("WebSocket disconnected.")
    except Exception as e:
        logger.error(f"WebSocket error: {e}")
    finally:
        try:
            await websocket.close()
        except:
            pass

if __name__ == "__main__":
    import uvicorn
    # Standard uvicorn launcher running on localhost:8000
    uvicorn.run("main:app", host="127.0.0.1", port=8000, reload=True)
