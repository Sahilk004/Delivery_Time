from fastapi import FastAPI
from pydantic import BaseModel
import joblib
import pandas as pd
from fastapi.middleware.cors import CORSMiddleware

app = FastAPI()
model = joblib.load('Delivery_Time.pkl')
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


class DeliveryInput(BaseModel):
    distance_km: float
    delivery_person_age: int
    delivery_person_ratings: float
    restaurant_latitude: float
    restaurant_longitude: float
    delivery_location_latitude: float
    delivery_location_longitude: float
    temperature: float
    humidity: float
    precipitation: float
    traffic_level: str      # 'Low', 'Moderate', 'High', 'Very High', 'Very Low'
    order_type: str
    vehicle_type: str
    weather_description: str

@app.post("/predict")
def predict_delivery_time(data: DeliveryInput):
    input_df = pd.DataFrame([{
        'Distance': data.distance_km,
        'Delivery Person Age': data.delivery_person_age,
        'Delivery Person Ratings': data.delivery_person_ratings,
        'Restaurant Latitude': data.restaurant_latitude,
        'Restaurant Longitude': data.restaurant_longitude,
        'Delivery Location Latitude': data.delivery_location_latitude,
        'Delivery Location Longitude': data.delivery_location_longitude,
        'Temperature': data.temperature,
        'Humidity': data.humidity,
        'Precipitation': data.precipitation,
        'Traffic Level': data.traffic_level,
        'Order Type': data.order_type,
        'Vehicle Type': data.vehicle_type,
        'Weather Description': data.weather_description
    }])

    prediction = model.predict(input_df)[0]

    response = {"predicted_delivery_time_minutes": round(float(prediction), 1)}

    # Rainy-day reliability warning (see below)
    if data.precipitation > 0:
        response["warning"] = "This prediction involves rain — the model was trained on very little rainy-day data, so this estimate may be less reliable."

    return response