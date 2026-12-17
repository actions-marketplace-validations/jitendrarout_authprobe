from flask import Flask
app = Flask(__name__)
@app.route('/flask/hello')
def a(): pass
@app.route('/flask/items', methods=['GET', 'POST'])
def b(): pass
@bp.get('/flask/v2')
def c(): pass
# @app.route('/flask/commented')
