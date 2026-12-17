from flask import Flask, request
app = Flask(__name__)

@app.route("/flask/login", methods=["POST"])
def login():
    data = request.get_json()
    user = data['username']
    pw = request.json['password']
    return {}
