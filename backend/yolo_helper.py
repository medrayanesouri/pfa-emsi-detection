import os
import cv2
import numpy as np
import logging
from ultralytics import YOLO

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("yolo_helper")

# Class definitions for the custom EMSI project
CLASS_NAMES = {
    0: "logo_emsi",
    1: "personne",
    2: "stylo",
    3: "cartable",
    4: "telephone"
}

# Color palette (RGB format for drawing)
CLASS_COLORS = {
    0: (45, 160, 240),   # EMSI Gold/Amber: (BGR: 45, 160, 240)
    1: (76, 175, 80),    # Emerald/Teal Green: (BGR: 76, 175, 80)
    2: (244, 67, 54),    # Bright Blue: (BGR: 244, 67, 54)
    3: (156, 39, 176),   # Royal Purple: (BGR: 156, 39, 176)
    4: (233, 30, 99)     # Deep Pink: (BGR: 233, 30, 99)
}

# Fallback mapping from COCO dataset classes to EMSI custom classes
# COCO classes: 0: person, 24: backpack, 67: cell phone, 73: book (mapped to pen/stylo for mock), 11: stop sign (mapped to EMSI logo for mock)
COCO_MAPPING = {
    0: 1,   # person -> personne
    24: 3,  # backpack -> cartable
    67: 4,  # cell phone -> telephone
    73: 2,  # book -> stylo
    11: 0   # stop sign -> logo_emsi
}

class YOLOWrapper:
    def __init__(self):
        self.model = None
        self.is_custom = False
        self.load_model()

    def load_model(self):
        # Target weight path
        custom_weight_path = os.path.join(os.path.dirname(__file__), "models", "best.pt")
        
        if os.path.exists(custom_weight_path):
            try:
                logger.info(f"Loading custom EMSI YOLOv8s weights from {custom_weight_path}...")
                self.model = YOLO(custom_weight_path)
                self.is_custom = True
                logger.info("Custom EMSI model loaded successfully!")
            except Exception as e:
                logger.error(f"Failed to load custom weights: {e}. Falling back to standard YOLOv8s.")
                self.load_fallback()
        else:
            logger.warning(f"Custom weights not found at {custom_weight_path}.")
            self.load_fallback()

    def load_fallback(self):
        try:
            logger.info("Loading standard YOLOv8s weights (pre-trained on COCO)...")
            self.model = YOLO("yolov8s.pt")
            self.is_custom = False
            logger.info("Standard YOLOv8s model loaded successfully as fallback.")
        except Exception as e:
            logger.error(f"Failed to load standard model: {e}")
            raise e

    def predict(self, frame, conf_threshold=0.25):
        if self.model is None:
            return [], frame

        # Run inference
        results = self.model(frame, conf=conf_threshold, verbose=False)
        if not results:
            return [], frame

        detections = []
        result = results[0]
        boxes = result.boxes

        for box in boxes:
            # Extract box parameters
            x1, y1, x2, y2 = map(int, box.xyxy[0].tolist())
            conf = float(box.conf[0])
            original_cls = int(box.cls[0])

            # Class mapping logic
            if self.is_custom:
                cls_id = original_cls
                # Safety check if model has different number of classes
                if cls_id not in CLASS_NAMES:
                    continue
                cls_name = CLASS_NAMES[cls_id]
            else:
                # If using standard COCO, map COCO class IDs to custom EMSI class IDs
                if original_cls in COCO_MAPPING:
                    cls_id = COCO_MAPPING[original_cls]
                    cls_name = CLASS_NAMES[cls_id]
                else:
                    # Skip other COCO classes
                    continue

            detections.append({
                "box": [x1, y1, x2, y2],
                "class_id": cls_id,
                "class_name": cls_name,
                "confidence": conf
            })

        # Draw annotations on a copy of the frame
        annotated_frame = self.annotate(frame, detections)

        return detections, annotated_frame

    def annotate(self, frame, detections):
        annotated = frame.copy()
        
        for det in detections:
            x1, y1, x2, y2 = det["box"]
            cls_id = det["class_id"]
            cls_name = det["class_name"]
            conf = det["confidence"]

            # BGR color for drawing
            # Custom CLASS_COLORS contains RGB, we convert to BGR for OpenCV
            rgb_color = CLASS_COLORS.get(cls_id, (0, 255, 0))
            bgr_color = (rgb_color[2], rgb_color[1], rgb_color[0])

            # Draw smooth bounding box with rounded corners
            # 1. Main bounding box rectangle
            cv2.rectangle(annotated, (x1, y1), (x2, y2), bgr_color, 2, lineType=cv2.LINE_AA)

            # 2. Draw fancy semi-transparent label tag
            label = f"{cls_name} {conf:.2f}"
            font = cv2.FONT_HERSHEY_SIMPLEX
            font_scale = 0.5
            font_thickness = 1
            
            (label_w, label_h), baseline = cv2.getTextSize(label, font, font_scale, font_thickness)
            
            # Label background coordinates
            tx1 = x1
            ty1 = max(y1 - label_h - 10, 0)
            tx2 = x1 + label_w + 10
            ty2 = y1

            # Draw filled rectangle for label background
            cv2.rectangle(annotated, (tx1, ty1), (tx2, ty2), bgr_color, -1)

            # Determine text color (white for high contrast)
            text_color = (255, 255, 255)
            # If color is gold/yellow, use dark text for contrast
            if cls_id == 0:
                text_color = (0, 0, 0)

            # Draw label text
            cv2.putText(
                annotated,
                label,
                (tx1 + 5, ty2 - 5),
                font,
                font_scale,
                text_color,
                font_thickness,
                lineType=cv2.LINE_AA
            )

        return annotated

# Global model wrapper instance
yolo_model = YOLOWrapper()
