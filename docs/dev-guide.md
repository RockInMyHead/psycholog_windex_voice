# Developer Guide

## Architecture Overview

Windexs-Психолог follows a modular, domain-driven architecture with clear separation of concerns.

### Tech Stack
- **Frontend**: React + TypeScript + Vite
- **Backend**: Node.js + Express + SQLite + Drizzle ORM
- **Database**: SQLite with WAL mode
- **API**: REST with OpenAPI 3.0 specification
- **Validation**: Joi schemas
- **Authentication**: JWT + httpOnly cookies
- **Testing**: Jest/Vitest + Playwright

### Project Structure
```
/
├── server/
│   ├── app.js                    # Main application (composition layer)
│   ├── database.js               # DEPRECATED - compatibility exports
│   ├── db/                       # Database configuration
│   │   ├── schema/               # Drizzle schemas
│   │   └── index.js              # DB connection
│   ├── modules/                  # Domain modules
│   │   ├── users/                # User management
│   │   ├── profiles/             # User profiles
│   │   ├── quotes/               # Quotes system
│   │   ├── meditations/          # Meditation sessions
│   │   ├── stats/                # Statistics
│   │   ├── access/               # Access control
│   │   ├── chat/                 # Chat system
│   │   ├── audio/                # Audio processing
│   │   ├── wallet/               # Payment system
│   │   └── payments/             # Payment processing
│   └── middlewares/              # Express middlewares
├── src/                          # Frontend React app
├── docs/                         # Documentation
├── scripts/                      # Maintenance scripts
└── systemd/                      # Systemd services
```

### Module Structure
Each domain module follows the same pattern:

```
modules/[domain]/
├── [domain].repo.js      # Database operations only
├── [domain].service.js   # Business logic + validation
├── [domain].routes.js    # HTTP handlers + middleware
└── [domain].validators.js # Joi validation schemas
```

## Getting Started

### Prerequisites
- Node.js 18+
- SQLite 3.35+
- Git

### Local Development Setup

1. **Clone repository**
   ```bash
git clone https://github.com/your-org/windexs-psycholog.git
cd windexs-psycholog
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Setup environment**
   ```bash
   cp server/.env.example server/.env
   # Edit .env with your configuration
   ```

4. **Initialize database**
   ```bash
   npm run db:migrate
   ```

5. **Start development servers**
   ```bash
   npm run dev
   # Starts both backend (port 1033) and frontend (port 5173)
   ```

### Environment Configuration

```bash
# Server
PORT=1033
NODE_ENV=development

# Database
SQLITE_PATH=./data/app.db

# OpenAI
OPENAI_API_KEY=your_openai_key

# Payments
YOOKASSA_SHOP_ID=your_shop_id
YOOKASSA_SECRET_KEY=your_secret_key

# JWT
JWT_SECRET=your_jwt_secret

# CORS
ALLOWED_ORIGINS=http://localhost:5173,https://yourdomain.com
```

## Development Workflow

### Adding New Features

#### 1. Choose Domain Module
Identify which domain your feature belongs to:
- **Users**: User accounts, authentication
- **Profiles**: User preferences, psychological profile
- **Chat**: Conversations with AI
- **Audio**: Voice calls, transcriptions
- **Wallet**: Payments, balance
- **Stats**: Analytics, reporting

#### 2. Add Database Schema (if needed)
```typescript
// server/db/schema/newFeature.ts
export const newFeature = sqliteTable('new_feature', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull(),
  // ... fields
});
```

Update `server/db/schema/index.ts` and run migrations.

#### 3. Add Validation Schema
```javascript
// modules/[domain]/[domain].validators.js
const createFeatureSchema = Joi.object({
  field: Joi.string().required(),
  optionalField: Joi.number().optional()
});
```

#### 4. Add Repository Methods
```javascript
// modules/[domain]/[domain].repo.js
async createFeature(data) {
  return await db.insert(schema.newFeature).values(data).returning();
}

async getFeatureById(id) {
  return await db.select()
    .from(schema.newFeature)
    .where(eq(schema.newFeature.id, id));
}
```

#### 5. Add Service Logic
```javascript
// modules/[domain]/[domain].service.js
async createFeature(validatedData) {
  // Business logic here
  const result = await this.repo.createFeature(validatedData);

  // Post-processing, events, etc.
  return result;
}
```

#### 6. Add HTTP Route
```javascript
// modules/[domain]/[domain].routes.js
router.post('/', validateBody(createFeatureSchema), async (req, res) => {
  const result = await featureService.createFeature(req.body);
  sendSuccess(res, result);
});
```

#### 7. Update API Contract
Add new endpoints to `docs/openapi.yaml` with request/response schemas.

#### 8. Add Frontend Integration
```typescript
// src/services/api.ts
export const featureApi = {
  create: (data: CreateFeatureRequest) =>
    api.post('/feature', data),
  list: (params: FeatureListParams) =>
    api.get('/feature', { params })
};
```

### Database Operations

#### Adding New Tables
1. **Create schema file** in `server/db/schema/`
2. **Export from index.ts**
3. **Create migration** in `server/db/migrations/`
4. **Update repo classes** with new queries

#### Running Migrations
```bash
# Development
npm run db:migrate

# Production (with backup)
sqlite3 $SQLITE_PATH "VACUUM INTO backup-$(date +%s).db;"
npm run db:migrate
```

#### Adding Indexes
```sql
CREATE INDEX idx_table_field ON table_name(field_name);
CREATE UNIQUE INDEX idx_table_unique ON table_name(field1, field2);
```

### API Design Principles

#### Response Format
All API responses follow consistent format:
```json
{
  "ok": true,
  "data": { /* response data */ }
}
```

Error responses:
```json
{
  "ok": false,
  "error": {
    "code": "ERROR_CODE",
    "message": "Human readable message",
    "details": { /* validation details */ }
  }
}
```

#### Error Codes
Standard error codes used across the API:
- `VALIDATION_ERROR`: Invalid input data
- `UNAUTHORIZED`: Authentication required
- `FORBIDDEN`: Access denied
- `NOT_FOUND`: Resource not found
- `USER_EMAIL_EXISTS`: Email already registered
- `INSUFFICIENT_FUNDS`: Wallet balance too low

#### Authentication
- **Bearer tokens** for API access
- **httpOnly cookies** for refresh tokens
- **JWT payload** contains user ID and permissions

#### Validation
- **Joi schemas** for all input validation
- **Detailed error messages** in response
- **Type safety** with TypeScript interfaces

## Testing Strategy

### Unit Tests
```bash
# Run backend unit tests
npm test

# Run with coverage
npm run test:coverage

# Run specific test
npm test -- users.service.test.js
```

### Integration Tests
```bash
# Run API integration tests
npm run test:integration

# Test specific module
npm run test:integration -- --grep "users"
```

### E2E Tests
```bash
# Run end-to-end tests
npm run test:e2e

# Run in specific browser
npm run test:e2e -- --project=chromium
```

### Manual Testing
```bash
# Health checks
curl http://localhost:1033/health
curl http://localhost:1033/ready

# API testing
curl -X POST http://localhost:1033/api/users \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","name":"Test","password":"test123"}'
```

## Deployment

### Development Deployment
```bash
# Build and start
npm run build
npm start
```

### Production Deployment
```bash
# Use Docker Compose
docker-compose up -d

# Or systemd services
sudo systemctl start zen-mind-mate
sudo systemctl start zen-mind-mate-backup.timer
```

### Environment Checklist
- [ ] `SQLITE_PATH` configured correctly
- [ ] Database file has proper permissions
- [ ] Backup directory exists and is writable
- [ ] Environment variables set
- [ ] SSL certificates (if HTTPS)
- [ ] Monitoring alerts configured

## Troubleshooting

### Common Issues

#### Database Connection Failed
```bash
# Check database file exists
ls -la data/app.db

# Check permissions
ls -ld data/

# Check SQLite can open it
sqlite3 data/app.db "SELECT 1;"
```

#### API Returns 500
```bash
# Check application logs
tail -f logs/app.log

# Check database integrity
sqlite3 data/app.db "PRAGMA integrity_check;"

# Restart application
npm restart
```

#### High Memory Usage
```bash
# Check Node.js heap
# Open Chrome DevTools → Memory tab

# Check for memory leaks
npm run test:memory
```

#### Authentication Issues
```bash
# Check JWT secret is set
echo $JWT_SECRET

# Check token expiration
# Use jwt.io to decode tokens
```

### Performance Monitoring

#### Database Performance
```sql
-- Check slow queries
SELECT * FROM sqlite_stat1;

-- Check table sizes
SELECT name, sql FROM sqlite_master WHERE type='table';

-- Analyze query plans
EXPLAIN QUERY PLAN SELECT * FROM users WHERE email = 'test@example.com';
```

#### Application Metrics
- Response times per endpoint
- Error rates
- Database connection pool usage
- Memory and CPU usage

## Contributing

### Code Style
- **ESLint**: `npm run lint`
- **Prettier**: `npm run format`
- **TypeScript**: Strict mode enabled
- **Imports**: Group by external/internal, sort alphabetically

### Commit Messages
```
feat: add user profile management
fix: resolve authentication bug
docs: update API documentation
refactor: migrate to domain modules
test: add integration tests for payments
```

### Pull Request Process
1. **Create feature branch** from `main`
2. **Write tests** for new functionality
3. **Update documentation** if needed
4. **Run full test suite**
5. **Create PR** with description
6. **Code review** and approval
7. **Merge** after CI passes

## Support

### Getting Help
1. **Check documentation** first (this guide, runbook, API spec)
2. **Search existing issues** in repository
3. **Ask in team chat** for immediate help
4. **Create issue** for bugs or feature requests

### Escalation Paths
- **Code reviews**: Tech lead
- **Architecture decisions**: Engineering manager
- **Production incidents**: On-call engineer → Engineering manager
- **Security issues**: Security team immediately

---

*Last updated: $(date)*
