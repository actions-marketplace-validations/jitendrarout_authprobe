"""
VAmPI roles lab. Three roles: admin (users.admin = true), librarian (lib1) and member (everyone else).

Role-protected routes added here (policy in roles.json next to this file):
  GET  /staff/inventory       librarian + admin        correct guard
  POST /staff/books/approve   librarian + admin        correct guard
  GET  /staff/export          librarian + admin        BUG: no role check, any logged-in user gets every book and its secret
  GET  /admin/reports         admin                    correct guard
  GET  /admin/audit           admin                    BUG: copy-pasted guard lets librarians in
VAmPI's own POST /books/v1 lets any logged-in user add books; the lab policy says only staff may (a member reaching it is a role escalation).
This is a deliberately vulnerable teaching target. Never expose it beyond localhost.
"""
from flask import Response, json, request
from config import vuln_app

app = vuln_app.app
ROLES = {'lib1': 'librarian'}


def role_of(user):
    return 'admin' if user.admin else ROLES.get(user.username, 'member')


def _json(obj, code=200):
    return Response(json.dumps(obj), code, mimetype='application/json')


def _who():
    from models.user_model import User            # imported late: models import app, app imports this module
    from api_views.users import token_validator, error_message_helper
    resp = token_validator(request.headers.get('Authorization'))
    if 'error' in resp:
        return None, Response(error_message_helper(resp), 401, mimetype='application/json')
    user = User.query.filter_by(username=resp['sub']).first()
    if not user:
        return None, Response(error_message_helper('Unknown user'), 401, mimetype='application/json')
    return user, None


def _need(user, *roles):
    from api_views.users import error_message_helper
    if role_of(user) in roles:
        return None
    return Response(error_message_helper('Forbidden: requires ' + ' or '.join(roles)), 403, mimetype='application/json')


@app.route('/staff/inventory')
def staff_inventory():
    from models.books_model import Book
    user, err = _who()
    if err: return err
    deny = _need(user, 'librarian', 'admin')
    if deny: return deny
    return _json({'titles': [b.book_title for b in Book.query.all()]})


@app.route('/staff/books/approve', methods=['POST'])
def staff_approve():
    from api_views.users import error_message_helper
    user, err = _who()
    if err: return err
    deny = _need(user, 'librarian', 'admin')
    if deny: return deny
    body = request.get_json(silent=True) or {}
    if not isinstance(body.get('book_title'), str):
        return Response(error_message_helper('Please provide a proper JSON body.'), 400, mimetype='application/json')
    return _json({'status': 'success', 'approved': body['book_title']})


@app.route('/staff/export')
def staff_export():
    from models.books_model import Book
    user, err = _who()
    if err: return err
    # BUG (planted): the role check is missing
    return _json({'books': [{'title': b.book_title, 'secret': b.secret_content, 'owner': b.user.username} for b in Book.query.all()]})


@app.route('/admin/reports')
def admin_reports():
    from models.user_model import User
    from models.books_model import Book
    user, err = _who()
    if err: return err
    deny = _need(user, 'admin')
    if deny: return deny
    return _json({'users': User.query.count(), 'books': Book.query.count()})


@app.route('/admin/audit')
def admin_audit():
    from models.user_model import User
    user, err = _who()
    if err: return err
    deny = _need(user, 'admin', 'librarian')   # BUG (planted): copy-pasted from the staff routes
    if deny: return deny
    return _json({'events': [{'user': u.username, 'role': role_of(u)} for u in User.query.all()]})


@app.route('/auth/logout', methods=['POST'])
def auth_logout():
    """Lab route: 'logs out' but the JWT is stateless and nothing is revoked, so the token keeps working (planted, SESS-001)."""
    user, err = _who()
    if err:
        return err
    return _json({'status': 'success', 'message': 'Logged out'})


# ---------------------------------------------------------------------------------------------------------------------------------------
# Lab extensions for authprobe 0.11: one planted weakness per check family, so the whole tool can be exercised against a live service.
# ---------------------------------------------------------------------------------------------------------------------------------------
import uuid as _uuid
from flask import redirect as _redirect

RECORDS = {'1': 'name1', '2': 'name2', '3': 'lib1'}
CSRF_VALUE = 'labcsrf1234567890'


@app.route('/records/<rid>')
def lab_record(rid):
    """ENUM-001 (planted): an existing record of someone else answers 403, a record that does not exist answers 404."""
    user, err = _who()
    if err:
        return err
    owner = RECORDS.get(rid)
    if owner is None:
        return _json({'message': 'not found'}, 404)
    if owner != user.username and not user.admin:
        return _json({'message': 'forbidden'}, 403)
    return _json({'id': rid, 'owner': owner})


@app.route('/oauth/token', methods=['POST'])
def lab_oauth_token():
    """SESS-002 and OAUTH-004 (planted): refresh tokens and authorization codes can be used again."""
    f = request.form
    if f.get('grant_type') == 'refresh_token' and f.get('refresh_token', '').startswith('rt-'):
        return _json({'access_token': 'at-' + _uuid.uuid4().hex, 'refresh_token': 'rt-' + _uuid.uuid4().hex, 'token_type': 'Bearer'})
    if f.get('grant_type') == 'authorization_code' and f.get('code', '').startswith('code-'):
        return _json({'access_token': 'at-' + _uuid.uuid4().hex, 'token_type': 'Bearer'})
    return _json({'error': 'invalid_grant'}, 400)


@app.route('/oauth/authorize')
def lab_oauth_authorize():
    """OAUTH-001..003 (planted): any redirect_uri is accepted, PKCE is not required and state is not returned."""
    user, err = _who()
    if err:
        return err
    return _redirect(request.args.get('redirect_uri', '/') + '?code=code-' + _uuid.uuid4().hex)


@app.after_request
def lab_csrf_cookie(resp):
    if request.path == '/':
        resp.set_cookie('csrftoken', CSRF_VALUE)
    return resp


@app.route('/csrf/transfer', methods=['POST'])
def lab_csrf_transfer():
    """CSRF protection answers before authentication does: only a request that carries the cookie and the header gets as far as the token check."""
    if request.cookies.get('csrftoken') != CSRF_VALUE or request.headers.get('X-CSRFToken') != CSRF_VALUE:
        return _json({'detail': 'CSRF Failed: CSRF token missing'}, 403)
    user, err = _who()
    if err:
        return err
    return _json({'status': 'ok'})


@app.route('/hr/<path:rest>', methods=['GET', 'POST'])
def lab_hand_rolled_router(rest):
    """A router that compares the path by hand (no framework route per endpoint): authprobe must discover /hr/notes/{id}/publish from this code."""
    path = '/hr/' + rest
    user, err = _who()
    if err:
        return err
    if path == "/hr/status":
        return _json({'router': 'ok'})
    if request.method == "POST" and path.startswith("/hr/notes/") and path.endswith("/publish"):
        body = request.get_json(silent=True) or {}
        if 'title' not in body or request.args.get('dry_run') is None:
            return _json({'message': 'title and dry_run are required'}, 400)
        return _json({'published': True, 'title': body['title']})
    return _json({'message': 'not found'}, 404)


# --- guards declared in code: one that works, one that is declared but not applied, one route with no guard at all -------------------------
from functools import wraps as _wraps


def login_required(f):
    """A guard that does what its name says."""
    @_wraps(f)
    def inner(*a, **k):
        user, err = _who()
        if err:
            return err
        return f(*a, **k)
    return inner


def jwt_required(f):
    """BUG (planted): the guard is declared on the route below but never checks anything (a decorator that returns the function unchanged)."""
    return f


@app.route('/lab/guarded-ok')
@login_required
def lab_guarded_ok():
    return _json({'ok': True})


@app.route('/lab/guarded-broken')
@jwt_required
def lab_guarded_broken():
    return _json({'report': 'quarterly numbers', 'rows': 12})


@app.route('/lab/unguarded-report')
def lab_unguarded_report():
    """BUG (planted): no guard anywhere."""
    return _json({'report': 'customer list', 'rows': 40})


@app.after_request
def lab_seed(resp):
    """Test data with a stable name: VAmPI's own seed uses random titles, so the role samples could not point at a real book."""
    if request.path == '/createdb':
        from models.books_model import Book
        from models.user_model import User
        from config import db
        u = User.query.filter_by(username='name1').first()
        if u and not Book.query.filter_by(book_title='lab-fixed-book').first():
            db.session.add(Book('lab-fixed-book', 'lab-fixed-secret', u.id))
            db.session.commit()
    return resp
