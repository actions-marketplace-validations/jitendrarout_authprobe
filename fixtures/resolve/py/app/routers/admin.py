from flask import Blueprint
bp = Blueprint('admin', __name__, url_prefix='/ignored')
@bp.route('/stats', methods=['GET', 'POST'])
def stats(): pass
