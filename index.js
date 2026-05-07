const https = require('https');

class AuditLedge {
  constructor(apiKey, options = {}) {
    if (!apiKey) throw new Error('AuditLedge: apiKey is required');
    this.apiKey = apiKey;
    this.baseUrl = options.baseUrl || 'api.auditledge.com';
    this.version = 'v1';
  }

  _request(method, path, body = null) {
    return new Promise((resolve, reject) => {
      const data = body ? JSON.stringify(body) : null;
      const options = {
        hostname: this.baseUrl,
        path: `/${this.version}${path}`,
        method,
        headers: {
          'Authorization': `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json',
          ...(data && { 'Content-Length': Buffer.byteLength(data) }),
        },
      };

      const req = https.request(options, (res) => {
        let responseData = '';
        res.on('data', (chunk) => (responseData += chunk));
        res.on('end', () => {
          try {
            const parsed = JSON.parse(responseData);
            if (res.statusCode >= 200 && res.statusCode < 300) {
              resolve(parsed);
            } else {
              reject(new Error(parsed.message || `HTTP ${res.statusCode}`));
            }
          } catch (e) {
            reject(new Error('Failed to parse response'));
          }
        });
      });

      req.on('error', reject);
      if (data) req.write(data);
      req.end();
    });
  }

  /**
   * Log an audit event
   * @param {Object} event - The audit event
   * @param {Object} event.actor - Who performed the action
   * @param {string} event.action - What action was performed (e.g. "invoice.deleted")
   * @param {Object} event.resource - What was affected
   * @param {string} event.organization_id - The organization ID
   * @param {Object} event.metadata - Optional additional metadata
   */
  async log(event) {
    if (!event.actor) throw new Error('AuditLedge: event.actor is required');
    if (!event.action) throw new Error('AuditLedge: event.action is required');
    return this._request('POST', '/events', event);
  }

  /**
   * Query audit events
   * @param {Object} filters - Optional filters
   * @param {string} filters.actor_id - Filter by actor ID
   * @param {string} filters.action - Filter by action
   * @param {string} filters.organization_id - Filter by organization
   * @param {string} filters.from - ISO date string (start)
   * @param {string} filters.to - ISO date string (end)
   * @param {number} filters.limit - Max results (default 50)
   * @param {number} filters.offset - Pagination offset
   */
  async query(filters = {}) {
    const params = new URLSearchParams(filters).toString();
    return this._request('GET', `/events${params ? `?${params}` : ''}`);
  }

  /**
   * Get a single event by ID
   * @param {string} eventId - The event ID
   */
  async get(eventId) {
    if (!eventId) throw new Error('AuditLedge: eventId is required');
    return this._request('GET', `/events/${eventId}`);
  }

  /**
   * Export events as CSV or JSON
   * @param {Object} options
   * @param {string} options.format - 'csv' or 'json'
   * @param {string} options.organization_id - Filter by organization
   * @param {string} options.from - ISO date string
   * @param {string} options.to - ISO date string
   */
  async export(options = {}) {
    const params = new URLSearchParams(options).toString();
    return this._request('GET', `/events/export${params ? `?${params}` : ''}`);
  }
}

module.exports = AuditLedge;
