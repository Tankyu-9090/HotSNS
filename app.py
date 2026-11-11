import json
import math
import os
import requests
import secrets
import time
import psycopg2
from psycopg2.extras import RealDictCursor
from datetime import datetime
from flask import Flask, flash, render_template, request, redirect, url_for, send_from_directory, session
import urllib3

urllib3.disable_warnings(urllib3.exceptions.InsecureRequestWarning)
app = Flask(__name__)
app.secret_key = os.environ.get("SECRET_KEY")
if not app.secret_key:
    if (os.environ.get("RENDER") or
            os.environ.get("FLASK_ENV") == "production" or
            os.environ.get("APP_ENV") == "production"):
        raise RuntimeError("SECRET_KEY must be set in production.")
    app.secret_key = secrets.token_hex(32)

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DATA_FILE = os.path.join(BASE_DIR, 'data.json')
CITY_DATA_FILE = os.path.join(BASE_DIR, 'city_data.json')
PROFILES_FILE = os.path.join(BASE_DIR, 'profiles.json')
DATABASE_URL = os.environ.get("DATABASE_URL")
ADMIN_PASSWORD = "0000"
MAX_DISPLAY_NAME_LENGTH = 40

@app.before_request
def ensure_user_id():
    if "user_id" not in session:
        session["user_id"] = secrets.token_hex(16)

PREFECTURE_COORDINATES = {
    "北海道": {"lat": 43.0642, "lon": 141.3469}, "青森県": {"lat": 40.8244, "lon": 140.7400},
    "岩手県": {"lat": 39.7036, "lon": 141.1570}, "宮城県": {"lat": 38.2688, "lon": 140.8721},
    "秋田県": {"lat": 39.7186, "lon": 140.1023}, "山形県": {"lat": 38.2404, "lon": 140.3636},
    "福島県": {"lat": 37.7500, "lon": 140.4678}, "茨城県": {"lat": 36.3418, "lon": 140.4468},
    "栃木県": {"lat": 36.5658, "lon": 139.8836}, "群馬県": {"lat": 36.3911, "lon": 139.0608},
    "埼玉県": {"lat": 35.8569, "lon": 139.6489}, "千葉県": {"lat": 35.6047, "lon": 140.1233},
    "東京都": {"lat": 35.6895, "lon": 139.6917}, "神奈川県": {"lat": 35.4478, "lon": 139.6425},
    "新潟県": {"lat": 37.9024, "lon": 139.0232}, "富山県": {"lat": 36.6953, "lon": 137.2113},
    "石川県": {"lat": 36.5947, "lon": 136.6256}, "福井県": {"lat": 36.0652, "lon": 136.2219},
    "山梨県": {"lat": 35.6639, "lon": 138.5683}, "長野県": {"lat": 36.6513, "lon": 138.1810},
    "岐阜県": {"lat": 35.3912, "lon": 136.7223}, "静岡県": {"lat": 34.9769, "lon": 138.3831},
    "愛知県": {"lat": 35.1802, "lon": 136.9066}, "三重県": {"lat": 34.7303, "lon": 136.5086},
    "滋賀県": {"lat": 35.0045, "lon": 135.8686}, "京都府": {"lat": 35.0210, "lon": 135.7556},
    "大阪府": {"lat": 34.6863, "lon": 135.5200}, "兵庫県": {"lat": 34.6913, "lon": 135.1830},
    "奈良県": {"lat": 34.6853, "lon": 135.8327}, "和歌山県": {"lat": 34.2260, "lon": 135.1675},
    "鳥取県": {"lat": 35.5036, "lon": 134.2383}, "島根県": {"lat": 35.4723, "lon": 133.0505},
    "岡山県": {"lat": 34.6618, "lon": 133.9350}, "広島県": {"lat": 34.3966, "lon": 132.4596},
    "山口県": {"lat": 34.1861, "lon": 131.4705}, "徳島県": {"lat": 34.0657, "lon": 134.5593},
    "香川県": {"lat": 34.3401, "lon": 134.0434}, "愛媛県": {"lat": 33.8416, "lon": 132.7657},
    "高知県": {"lat": 33.5597, "lon": 133.5311}, "福岡県": {"lat": 33.6064, "lon": 130.4180},
    "佐賀県": {"lat": 33.2494, "lon": 130.2988}, "長崎県": {"lat": 32.7448, "lon": 129.8737},
    "熊本県": {"lat": 32.7898, "lon": 130.7416}, "大分県": {"lat": 33.2382, "lon": 131.6126},
    "宮崎県": {"lat": 31.9111, "lon": 131.4239}, "鹿児島県": {"lat": 31.5602, "lon": 130.5580},
    "沖縄県": {"lat": 26.2124, "lon": 127.6809},
}

def load_json_file(filepath):
    if not os.path.exists(filepath): return {}
    with open(filepath, 'r', encoding='utf-8') as f:
        try:
            return json.load(f)
        except:
            return {}

def load_posts():
    if DATABASE_URL:
        initialize_database()
        connection = psycopg2.connect(DATABASE_URL)
        cursor = None
        try:
            cursor = connection.cursor(cursor_factory=RealDictCursor)
            cursor.execute("SELECT * FROM posts ORDER BY id DESC")
            return [dict(post) for post in cursor.fetchall()]
        finally:
            try:
                if cursor is not None:
                    cursor.close()
            finally:
                connection.close()

    data = load_json_file(DATA_FILE)
    return data if isinstance(data, list) else []

def save_posts(posts):
    with open(DATA_FILE, 'w', encoding='utf-8') as f:
        json.dump(posts, f, indent=4, ensure_ascii=False)

def load_user_profiles():
    if DATABASE_URL:
        initialize_database()
        connection = psycopg2.connect(DATABASE_URL)
        cursor = None
        try:
            cursor = connection.cursor(cursor_factory=RealDictCursor)
            cursor.execute("SELECT user_id, display_name FROM user_profiles")
            return {
                profile["user_id"]: profile["display_name"]
                for profile in cursor.fetchall()
            }
        finally:
            try:
                if cursor is not None:
                    cursor.close()
            finally:
                connection.close()

    profiles = load_json_file(PROFILES_FILE)
    return profiles if isinstance(profiles, dict) else {}

def save_user_profile(user_id, display_name):
    if DATABASE_URL:
        initialize_database()
        connection = psycopg2.connect(DATABASE_URL)
        cursor = None
        try:
            cursor = connection.cursor(cursor_factory=RealDictCursor)
            if display_name:
                cursor.execute(
                    """
                    INSERT INTO user_profiles (user_id, display_name)
                    VALUES (%s, %s)
                    ON CONFLICT (user_id)
                    DO UPDATE SET display_name = EXCLUDED.display_name
                    """,
                    (user_id, display_name)
                )
            else:
                cursor.execute(
                    "DELETE FROM user_profiles WHERE user_id = %s",
                    (user_id,)
                )
            connection.commit()
        finally:
            try:
                if cursor is not None:
                    cursor.close()
            finally:
                connection.close()
        return

    profiles = load_user_profiles()
    if display_name:
        profiles[user_id] = display_name
    else:
        profiles.pop(user_id, None)
    with open(PROFILES_FILE, 'w', encoding='utf-8') as f:
        json.dump(profiles, f, indent=4, ensure_ascii=False)

def initialize_database():
    connection = psycopg2.connect(DATABASE_URL)
    cursor = None
    try:
        cursor = connection.cursor(cursor_factory=RealDictCursor)
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS posts (
                id BIGINT PRIMARY KEY,
                location TEXT NOT NULL,
                heat TEXT NOT NULL,
                time TEXT NOT NULL,
                lat DOUBLE PRECISION NOT NULL,
                lon DOUBLE PRECISION NOT NULL,
                owner_id TEXT
            )
        """)
        cursor.execute("ALTER TABLE posts ADD COLUMN IF NOT EXISTS owner_id TEXT")
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS user_profiles (
                user_id TEXT PRIMARY KEY,
                display_name TEXT NOT NULL
            )
        """)
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS hot_sns_migrations (
                name TEXT PRIMARY KEY
            )
        """)
        cursor.execute(
            "SELECT 1 FROM hot_sns_migrations WHERE name = %s",
            ("data_json_to_posts",)
        )
        migration_complete = cursor.fetchone() is not None

        if not migration_complete:
            cursor.execute("SELECT COUNT(*) AS post_count FROM posts")
            post_count = cursor.fetchone()["post_count"]
            if post_count == 0:
                json_posts = load_json_file(DATA_FILE)
                if isinstance(json_posts, list) and json_posts:
                    cursor.executemany(
                        """
                        INSERT INTO posts (id, location, heat, time, lat, lon)
                        VALUES (%s, %s, %s, %s, %s, %s)
                        """,
                        [
                            (
                                post["id"], post["location"], post["heat"],
                                post["time"], post["lat"], post["lon"]
                            )
                            for post in json_posts
                        ]
                    )

            cursor.execute(
                "INSERT INTO hot_sns_migrations (name) VALUES (%s)",
                ("data_json_to_posts",)
            )

        connection.commit()
    finally:
        try:
            if cursor is not None:
                cursor.close()
        finally:
            connection.close()

def insert_post(post):
    initialize_database()
    connection = psycopg2.connect(DATABASE_URL)
    cursor = None
    try:
        cursor = connection.cursor(cursor_factory=RealDictCursor)
        cursor.execute(
            """
            INSERT INTO posts (id, location, heat, time, lat, lon, owner_id)
            VALUES (%s, %s, %s, %s, %s, %s, %s)
            """,
            (
                post["id"], post["location"], post["heat"], post["time"],
                post["lat"], post["lon"], post["owner_id"]
            )
        )
        connection.commit()
    finally:
        try:
            if cursor is not None:
                cursor.close()
        finally:
            connection.close()

def delete_post_from_database(post_id, owner_id, is_admin):
    initialize_database()
    connection = psycopg2.connect(DATABASE_URL)
    cursor = None
    try:
        cursor = connection.cursor(cursor_factory=RealDictCursor)
        if is_admin:
            cursor.execute("DELETE FROM posts WHERE id = %s", (post_id,))
        else:
            cursor.execute(
                "DELETE FROM posts WHERE id = %s AND owner_id = %s",
                (post_id, owner_id)
            )
        deleted = cursor.rowcount > 0
        connection.commit()
        return deleted
    finally:
        try:
            if cursor is not None:
                cursor.close()
        finally:
            connection.close()

def get_real_coordinates(prefecture, city):
    url = "https://nominatim.openstreetmap.org/search"
    headers = {'User-Agent': 'HotSNS-App/1.0', 'Accept-Language': 'ja'}
    query = f"日本 {prefecture} {city}"
    try:
        # 投稿時の1.2秒遅延を解消
        params = {'q': query, 'format': 'json', 'limit': 1, 'countrycodes': 'jp'}
        response = requests.get(url, params=params, headers=headers, timeout=5)
        data = response.json()
        if data:
            return {"lat": float(data[0]['lat']), "lon": float(data[0]['lon'])}
    except Exception as e:
        print(f"Geocoding Error: {e}")
    return PREFECTURE_COORDINATES.get(prefecture, {"lat": 35.6895, "lon": 139.6917})

@app.route('/favicon.ico')
def favicon():
    return send_from_directory(os.path.join(app.root_path, 'static'),
                               'favicon.ico', mimetype='image/vnd.microsoft.icon')

@app.route('/')
def index():
    posts = load_posts()
    profiles = load_user_profiles()
    for post in posts:
        post["display_name"] = profiles.get(post.get("owner_id"), "")
    city_data = load_json_file(CITY_DATA_FILE)
    prefectures = list(PREFECTURE_COORDINATES.keys())
    return render_template('index.html', 
                           posts=posts, 
                           prefectures=prefectures,
                           prefecture_city_data=city_data,
                           current_user_id=session["user_id"],
                           profile_name=profiles.get(session["user_id"], ""),
                           is_admin=session.get("is_admin", False))

@app.route('/profile', methods=['POST'])
def update_profile():
    display_name = request.form.get('display_name', '').strip()
    if len(display_name) > MAX_DISPLAY_NAME_LENGTH:
        return f"名前は{MAX_DISPLAY_NAME_LENGTH}文字以内で入力してください", 400
    save_user_profile(session["user_id"], display_name)
    flash("プロフィールを保存しました。", "success")
    return redirect(url_for('index'))

@app.route('/admin/login', methods=['POST'])
def admin_login():
    password = request.form.get('password', '')
    if secrets.compare_digest(
            password.encode("utf-8"), ADMIN_PASSWORD.encode("utf-8")):
        session["is_admin"] = True
        flash("管理者権限が有効になりました。", "success")
    else:
        flash("パスワードが正しくありません。", "error")
    return redirect(url_for('index'))

@app.route('/admin/logout', methods=['POST'])
def admin_logout():
    session.pop("is_admin", None)
    flash("管理者権限を解除しました。", "success")
    return redirect(url_for('index'))

@app.route('/post', methods=['POST'])
def add_post():
    location_mode = request.form.get('location_mode', 'manual')
    prefecture = request.form.get('prefecture')
    city = request.form.get('city')
    detail_address = request.form.get('address_detail')
    heat = request.form.get('heat')
    
    if not heat:
        return "場所と暑さは必須項目です", 400

    if location_mode == 'current':
        try:
            latitude = float(request.form.get('latitude', ''))
            longitude = float(request.form.get('longitude', ''))
        except (TypeError, ValueError):
            return "現在地を取得してから投稿してください", 400
        if (not math.isfinite(latitude) or not math.isfinite(longitude) or
                not -90 <= latitude <= 90 or not -180 <= longitude <= 180):
            return "有効な現在地を取得してから投稿してください", 400
        coords = {'lat': latitude, 'lon': longitude}
        location = "現在地からの投稿"
        if detail_address:
            location = f"{location} {detail_address}".strip()
    elif location_mode == 'manual':
        if not all([prefecture, city]):
            return "場所と暑さは必須項目です", 400
        coords = get_real_coordinates(prefecture, city)
        location = f"{prefecture} {city} {detail_address}".strip()
    else:
        return "場所と暑さは必須項目です", 400
    
    new_post = {
        'id': int(time.time() * 1000),
        'location': location,
        'heat': heat,
        # "%m月%d日 %H時%M分" から "%Y年%m月%d日 %H時%M分" に変更
        'time': datetime.now().strftime("%Y年%m月%d日 %H時%M分"),
        'lat': coords['lat'],
        'lon': coords['lon'],
        'owner_id': session["user_id"]
    }
    
    if DATABASE_URL:
        insert_post(new_post)
    else:
        posts = load_posts()
        posts.insert(0, new_post)
        save_posts(posts)
    flash("暑さ情報を投稿しました。", "success")
    return redirect(url_for('index'))

@app.route('/delete/<int:post_id>', methods=['POST'])
def delete_post(post_id):
    is_admin = session.get("is_admin", False)
    if DATABASE_URL:
        deleted = delete_post_from_database(post_id, session["user_id"], is_admin)
    else:
        posts = load_posts()
        new_posts = [
            post for post in posts
            if not (
                post.get('id') == post_id and
                (is_admin or post.get('owner_id') == session["user_id"])
            )
        ]
        deleted = len(new_posts) != len(posts)
        if deleted:
            save_posts(new_posts)
    if deleted:
        flash("投稿を削除しました。", "success")
    else:
        flash("投稿を削除できませんでした。権限または投稿の状態を確認してください。", "error")
    return redirect(url_for('index'))

if __name__ == '__main__':
    app.run(debug=True)