import xmlrpc.client
import os
import socket

# Set a global timeout for XML-RPC requests
socket.setdefaulttimeout(10)

class OdooClient:
    def __init__(self):
        self.url = os.getenv("ODOO_URL", "http://localhost:8069")
        self.db = os.getenv("ODOO_DB", "intellicore")
        self.username = os.getenv("ODOO_USERNAME", "abhishekbadoor@gmail.com")
        self.password = os.getenv("ODOO_PASSWORD", "OdooForNow")
        self.uid = None
        self.models = None

    def _authenticate(self):
        try:
            common = xmlrpc.client.ServerProxy('{}/xmlrpc/2/common'.format(self.url))
            self.uid = common.authenticate(self.db, self.username, self.password, {})
            if self.uid:
                self.models = xmlrpc.client.ServerProxy('{}/xmlrpc/2/object'.format(self.url))
                print(f"Successfully authenticated to Odoo. UID: {self.uid}")
            else:
                print("Failed to authenticate to Odoo. Check credentials.")
        except Exception as e:
            print(f"Error connecting to Odoo: {e}")

    def execute(self, model, method, *args, **kwargs):
        if not self.uid:
            self._authenticate()
        if not self.uid:
            raise Exception("Not authenticated to Odoo")
        return self.models.execute_kw(self.db, self.uid, self.password, model, method, args, kwargs)

    def search_read(self, model, domain, fields=None, offset=0, limit=None):
        kwargs = {}
        if fields:
            kwargs['fields'] = fields
        if offset:
            kwargs['offset'] = offset
        if limit:
            kwargs['limit'] = limit
        return self.execute(model, 'search_read', domain, **kwargs)

    def create(self, model, vals):
        return self.execute(model, 'create', vals)

    def write(self, model, ids, vals):
        return self.execute(model, 'write', ids, vals)

    def unlink(self, model, ids):
        return self.execute(model, 'unlink', ids)

# Singleton instance to be imported across routers
odoo_client = OdooClient()
