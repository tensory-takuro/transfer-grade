# システム構成図
## 受入検査自動化システム

**作成日**: 2025年1月21日  
**バージョン**: 1.0

---

## 目次

1. [システム全体構成](#1-システム全体構成)
2. [アプリケーション層構成](#2-アプリケーション層構成)
3. [データベース構成](#3-データベース構成)
4. [セキュリティ構成](#4-セキュリティ構成)
5. [デプロイメント構成](#5-デプロイメント構成)
6. [監視・運用構成](#6-監視運用構成)

---

## 1. システム全体構成

### 1.1 高レベルアーキテクチャ

```mermaid
graph TB
    subgraph "ユーザー層"
        U1[管理者<br/>Admin]
        U2[検査員<br/>Inspector]
        U3[オペレーター<br/>Operator]
        U4[閲覧者<br/>Viewer]
    end

    subgraph "プレゼンテーション層"
        subgraph "Vercel Platform"
            WEB[Next.js 15<br/>Web Application]
            CDN[Vercel CDN<br/>Global Edge Network]
        end
    end

    subgraph "アプリケーション層"
        subgraph "Next.js Runtime"
            API[API Routes<br/>Server Actions]
            MW[Middleware<br/>Auth & Security]
            SSR[Server Components<br/>SSR/SSG]
        end
        
        subgraph "AI Services"
            GEMINI[Google Gemini 2.0<br/>OCR & LLM]
        end
    end

    subgraph "データ層"
        subgraph "Supabase Platform"
            AUTH[Supabase Auth<br/>JWT Authentication]
            DB[(PostgreSQL 15<br/>Primary Database)]
            STORAGE[Supabase Storage<br/>File Storage)]
            RT[Realtime<br/>WebSocket API]
        end
    end

    subgraph "外部サービス"
        MAIL[Email Service<br/>SMTP/SendGrid]
        MONITOR[Monitoring<br/>Vercel Analytics]
    end

    %% 接続関係
    U1 --> CDN
    U2 --> CDN
    U3 --> CDN
    U4 --> CDN
    
    CDN --> WEB
    WEB --> API
    WEB --> SSR
    API --> MW
    MW --> AUTH
    API --> GEMINI
    API --> DB
    API --> STORAGE
    WEB --> RT
    
    AUTH --> MAIL
    MONITOR --> WEB
    
    %% スタイル
    classDef userClass fill:#e1f5fe,stroke:#01579b,stroke-width:2px
    classDef webClass fill:#f3e5f5,stroke:#4a148c,stroke-width:2px
    classDef apiClass fill:#e8f5e8,stroke:#1b5e20,stroke-width:2px
    classDef dataClass fill:#fff3e0,stroke:#e65100,stroke-width:2px
    classDef aiClass fill:#fce4ec,stroke:#880e4f,stroke-width:2px
    
    class U1,U2,U3,U4 userClass
    class WEB,CDN,SSR webClass
    class API,MW apiClass
    class AUTH,DB,STORAGE,RT dataClass
    class GEMINI aiClass
```

### 1.2 技術スタック概要

| 層 | 技術 | 役割 |
|----|------|------|
| **フロントエンド** | Next.js 15, React 19, TypeScript | ユーザーインターフェース |
| **UI/UX** | Tailwind CSS, Shadcn/ui, Radix UI | スタイリング・コンポーネント |
| **バックエンド** | Next.js API Routes, Server Actions | ビジネスロジック・API |
| **認証** | Supabase Auth | ユーザー認証・認可 |
| **データベース** | PostgreSQL (Supabase) | データ永続化 |
| **ストレージ** | Supabase Storage | ファイル管理 |
| **AI処理** | Google Gemini 2.0 Flash | OCR・LLM処理 |
| **デプロイ** | Vercel | ホスティング・CDN |

---

## 2. アプリケーション層構成

### 2.1 Next.js アプリケーション構成

```mermaid
graph TB
    subgraph "Next.js Application"
        subgraph "App Router Structure"
            ROOT[app/]
            LAYOUT[layout.tsx<br/>Global Layout]
            PAGE[page.tsx<br/>Home Page]
            
            subgraph "Route Groups"
                MARKETING[(marketing)<br/>Landing Pages]
                DASHBOARD[(dashboard)<br/>Main App]
                ADMIN[(admin)<br/>Admin Panel]
            end
            
            subgraph "API Routes"
                API_AUTH[api/auth/]
                API_FILES[api/files/]
                API_OCR[api/ocr/]
                API_RECORDS[api/inspection-records/]
                API_MASTER[api/master-data/]
                API_ADMIN[api/admin/]
            end
        end
        
        subgraph "Components Architecture"
            subgraph "Common Components"
                UI[ui/<br/>Base Components]
                FORMS[forms/<br/>Form Components]
                LAYOUT_COMP[layout/<br/>Layout Components]
            end
            
            subgraph "Feature Components"
                AUTH_COMP[auth/<br/>Authentication]
                FILE_COMP[file-upload/<br/>File Management]
                INSPECTION[inspection/<br/>Inspection Forms]
                OCR_COMP[ocr/<br/>OCR Results]
                MASTER_COMP[master-data/<br/>Master Data]
            end
        end
        
        subgraph "Business Logic"
            HOOKS[hooks/<br/>Custom Hooks]
            UTILS[lib/utils/<br/>Utility Functions]
            TYPES[lib/types/<br/>Type Definitions]
            VALIDATION[lib/validation/<br/>Validation Schemas]
        end
    end

    %% 接続関係
    ROOT --> LAYOUT
    ROOT --> PAGE
    LAYOUT --> MARKETING
    LAYOUT --> DASHBOARD
    LAYOUT --> ADMIN
    
    DASHBOARD --> API_AUTH
    DASHBOARD --> API_FILES
    DASHBOARD --> API_OCR
    DASHBOARD --> API_RECORDS
    DASHBOARD --> API_MASTER
    ADMIN --> API_ADMIN
    
    DASHBOARD --> AUTH_COMP
    DASHBOARD --> FILE_COMP
    DASHBOARD --> INSPECTION
    DASHBOARD --> OCR_COMP
    DASHBOARD --> MASTER_COMP
    
    AUTH_COMP --> UI
    FILE_COMP --> UI
    INSPECTION --> UI
    OCR_COMP --> UI
    MASTER_COMP --> UI
    
    API_AUTH --> HOOKS
    API_FILES --> HOOKS
    API_OCR --> HOOKS
    
    HOOKS --> UTILS
    HOOKS --> TYPES
    UTILS --> VALIDATION
```

### 2.2 データフロー構成

```mermaid
graph LR
    subgraph "Client Side"
        BROWSER[Browser]
        CSR[Client-Side Rendering]
        STATE[State Management]
    end
    
    subgraph "Server Side"
        SSR[Server-Side Rendering]
        SA[Server Actions]
        API[API Routes]
        MW[Middleware]
    end
    
    subgraph "Data Sources"
        SUPABASE[Supabase<br/>Database]
        STORAGE[Supabase<br/>Storage]
        GEMINI[Gemini<br/>AI Services]
    end
    
    %% データフロー
    BROWSER -->|User Interaction| CSR
    CSR -->|Form Submission| SA
    CSR -->|API Calls| API
    
    SSR -->|Initial Data| BROWSER
    SA -->|Server Processing| SUPABASE
    API -->|CRUD Operations| SUPABASE
    API -->|File Operations| STORAGE
    API -->|AI Processing| GEMINI
    
    MW -->|Auth Check| API
    MW -->|Auth Check| SA
    
    SUPABASE -->|Real-time Updates| STATE
    
    %% スタイル
    classDef clientClass fill:#e3f2fd,stroke:#1976d2,stroke-width:2px
    classDef serverClass fill:#e8f5e8,stroke:#388e3c,stroke-width:2px
    classDef dataClass fill:#fff3e0,stroke:#f57c00,stroke-width:2px
    
    class BROWSER,CSR,STATE clientClass
    class SSR,SA,API,MW serverClass
    class SUPABASE,STORAGE,GEMINI dataClass
```

---

## 3. データベース構成

### 3.1 データベース物理構成

```mermaid
graph TB
    subgraph "Supabase Infrastructure"
        subgraph "Primary Database Cluster"
            MASTER[(PostgreSQL 15<br/>Master Node)]
            REPLICA1[(PostgreSQL 15<br/>Read Replica 1)]
            REPLICA2[(PostgreSQL 15<br/>Read Replica 2)]
        end
        
        subgraph "Connection Pooling"
            POOLER[PgBouncer<br/>Connection Pool]
            POOLER_TX[Transaction Mode<br/>Pool]
            POOLER_SESSION[Session Mode<br/>Pool]
        end
        
        subgraph "Backup & Recovery"
            BACKUP[Automated Backup<br/>Daily Full + WAL]
            PITR[Point-in-Time Recovery<br/>7 Days Retention]
        end
        
        subgraph "Extensions"
            RLS[Row Level Security<br/>Policy Engine]
            JSONB[JSONB Support<br/>Semi-structured Data]
            CRYPTO[pgcrypto<br/>Encryption Functions]
        end
    end
    
    subgraph "Application Layer"
        APP[Next.js Application]
        ADMIN[Admin Tools]
    end
    
    %% 接続関係
    APP --> POOLER
    ADMIN --> POOLER
    POOLER --> POOLER_TX
    POOLER --> POOLER_SESSION
    POOLER_TX --> MASTER
    POOLER_SESSION --> MASTER
    MASTER --> REPLICA1
    MASTER --> REPLICA2
    
    MASTER --> BACKUP
    BACKUP --> PITR
    
    MASTER --> RLS
    MASTER --> JSONB
    MASTER --> CRYPTO
```

### 3.2 データベーススキーマ構成

```mermaid
graph TB
    subgraph "Database Schemas"
        subgraph "auth (Supabase Auth)"
            AUTH_USERS[users<br/>Authentication Data]
        end
        
        subgraph "public (Application Schema)"
            subgraph "User Management"
                USER_PROFILES[user_profiles<br/>User Information]
                COMPANIES[companies<br/>Organization Data]
            end
            
            subgraph "File Management"
                UPLOADED_FILES[uploaded_files<br/>File Metadata]
            end
            
            subgraph "Inspection Data"
                INSPECTION_RECORDS[acceptance_inspection_records<br/>Main Records]
                INSPECTION_REPORTS[inspection_reports<br/>OCR Extracted Data]
                MILL_SHEETS[mill_sheet_lists<br/>Mill Sheet Data]
                MATERIAL_REPORTS[material_inspection_reports<br/>Material Data]
            end
            
            subgraph "Master Data"
                ACCEPTANCE_STANDARDS[acceptance_standards<br/>Inspection Standards]
                MASTER_DATA[master_data<br/>General Master Data]
            end
            
            subgraph "System Management"
                SYSTEM_CONFIG[system_config<br/>System Settings]
                VALIDATION_RULES[validation_rules<br/>AI Validation Rules]
                AUDIT_LOGS[audit_logs<br/>Audit Trail]
            end
        end
        
        subgraph "storage (Supabase Storage)"
            BUCKETS[Storage Buckets<br/>File Organization]
        end
    end
    
    %% 関係性
    AUTH_USERS --> USER_PROFILES
    USER_PROFILES --> COMPANIES
    USER_PROFILES --> UPLOADED_FILES
    USER_PROFILES --> AUDIT_LOGS
    
    UPLOADED_FILES --> INSPECTION_RECORDS
    UPLOADED_FILES --> INSPECTION_REPORTS
    UPLOADED_FILES --> MILL_SHEETS
    UPLOADED_FILES --> MATERIAL_REPORTS
    
    ACCEPTANCE_STANDARDS --> INSPECTION_RECORDS
    VALIDATION_RULES --> INSPECTION_RECORDS
    
    UPLOADED_FILES --> BUCKETS
```

---

## 4. セキュリティ構成

### 4.1 セキュリティ層構成

```mermaid
graph TB
    subgraph "Security Architecture"
        subgraph "Network Security"
            CDN[Vercel CDN<br/>DDoS Protection]
            FIREWALL[WAF<br/>Web Application Firewall]
            TLS[TLS 1.3<br/>End-to-End Encryption]
        end
        
        subgraph "Application Security"
            AUTH[Supabase Auth<br/>JWT Authentication]
            RBAC[RBAC System<br/>Role-Based Access Control]
            MW_SEC[Security Middleware<br/>Input Validation]
            RATE_LIMIT[Rate Limiting<br/>API Protection]
        end
        
        subgraph "Data Security"
            RLS[Row Level Security<br/>Database Level]
            ENCRYPTION[Data Encryption<br/>AES-256]
            MASKING[Data Masking<br/>Sensitive Information]
        end
        
        subgraph "Audit & Monitoring"
            AUDIT[Audit Logging<br/>All Operations]
            MONITOR[Security Monitoring<br/>Threat Detection]
            ALERT[Alert System<br/>Security Incidents]
        end
    end
    
    subgraph "External Threats"
        DDOS[DDoS Attacks]
        INJECTION[SQL Injection]
        XSS[XSS Attacks]
        CSRF[CSRF Attacks]
    end
    
    %% 防御関係
    DDOS -.->|Blocked by| CDN
    INJECTION -.->|Blocked by| MW_SEC
    XSS -.->|Blocked by| MW_SEC
    CSRF -.->|Blocked by| MW_SEC
    
    CDN --> FIREWALL
    FIREWALL --> TLS
    TLS --> AUTH
    AUTH --> RBAC
    RBAC --> MW_SEC
    MW_SEC --> RATE_LIMIT
    
    RATE_LIMIT --> RLS
    RLS --> ENCRYPTION
    ENCRYPTION --> MASKING
    
    MASKING --> AUDIT
    AUDIT --> MONITOR
    MONITOR --> ALERT
```

### 4.2 認証・認可フロー

```mermaid
graph LR
    subgraph "Authentication Flow"
        USER[User]
        LOGIN[Login Form]
        SUPABASE_AUTH[Supabase Auth]
        JWT[JWT Token]
    end
    
    subgraph "Authorization Flow"
        API[API Request]
        MIDDLEWARE[Auth Middleware]
        RBAC_CHECK[RBAC Permission Check]
        RESOURCE[Protected Resource]
    end
    
    subgraph "Session Management"
        TOKEN_REFRESH[Token Refresh]
        SESSION_STORE[Session Storage]
        LOGOUT[Logout]
    end
    
    %% フロー
    USER --> LOGIN
    LOGIN --> SUPABASE_AUTH
    SUPABASE_AUTH --> JWT
    JWT --> SESSION_STORE
    
    USER --> API
    API --> MIDDLEWARE
    MIDDLEWARE --> RBAC_CHECK
    RBAC_CHECK -->|Authorized| RESOURCE
    RBAC_CHECK -->|Unauthorized| API
    
    SESSION_STORE --> TOKEN_REFRESH
    TOKEN_REFRESH --> SUPABASE_AUTH
    USER --> LOGOUT
    LOGOUT --> SESSION_STORE
```

---

## 5. デプロイメント構成

### 5.1 Vercel デプロイメント

```mermaid
graph TB
    subgraph "Development"
        DEV_CODE[Source Code<br/>GitHub Repository]
        DEV_ENV[Development Environment<br/>Local/Preview]
    end
    
    subgraph "CI/CD Pipeline"
        GITHUB[GitHub Actions<br/>CI/CD Workflow]
        BUILD[Build Process<br/>Next.js Build]
        TEST[Automated Testing<br/>Unit/Integration Tests]
        DEPLOY[Deployment<br/>Vercel Platform]
    end
    
    subgraph "Vercel Infrastructure"
        subgraph "Edge Network"
            EDGE_US[Edge Node<br/>US East]
            EDGE_EU[Edge Node<br/>Europe]
            EDGE_ASIA[Edge Node<br/>Asia Pacific]
        end
        
        subgraph "Serverless Functions"
            API_FUNCTIONS[API Routes<br/>Serverless Functions]
            SERVER_ACTIONS[Server Actions<br/>Server-Side Logic]
        end
        
        subgraph "Static Assets"
            STATIC[Static Files<br/>CSS/JS/Images]
            CDN_CACHE[CDN Cache<br/>Global Distribution]
        end
    end
    
    subgraph "Production Environment"
        PROD[Production Deployment<br/>vercel.com]
        CUSTOM_DOMAIN[Custom Domain<br/>your-domain.com]
    end
    
    %% デプロイフロー
    DEV_CODE --> GITHUB
    GITHUB --> BUILD
    BUILD --> TEST
    TEST --> DEPLOY
    DEPLOY --> PROD
    
    PROD --> EDGE_US
    PROD --> EDGE_EU
    PROD --> EDGE_ASIA
    
    EDGE_US --> API_FUNCTIONS
    EDGE_EU --> API_FUNCTIONS
    EDGE_ASIA --> API_FUNCTIONS
    
    API_FUNCTIONS --> SERVER_ACTIONS
    
    STATIC --> CDN_CACHE
    CDN_CACHE --> EDGE_US
    CDN_CACHE --> EDGE_EU
    CDN_CACHE --> EDGE_ASIA
    
    PROD --> CUSTOM_DOMAIN
```

### 5.2 環境構成

```mermaid
graph TB
    subgraph "Environment Configuration"
        subgraph "Development"
            DEV_ENV[Development<br/>localhost:3000]
            DEV_DB[(Development DB<br/>Local Supabase)]
            DEV_STORAGE[Development Storage<br/>Local Files]
        end
        
        subgraph "Staging"
            STAGING_ENV[Staging<br/>staging.vercel.app]
            STAGING_DB[(Staging DB<br/>Supabase Staging)]
            STAGING_STORAGE[Staging Storage<br/>Supabase Storage]
        end
        
        subgraph "Production"
            PROD_ENV[Production<br/>your-domain.com]
            PROD_DB[(Production DB<br/>Supabase Production)]
            PROD_STORAGE[Production Storage<br/>Supabase Storage]
        end
        
        subgraph "External Services"
            GEMINI_API[Google Gemini API<br/>AI Services]
            EMAIL_SERVICE[Email Service<br/>SendGrid/SMTP]
        end
    end
    
    %% 環境別接続
    DEV_ENV --> DEV_DB
    DEV_ENV --> DEV_STORAGE
    DEV_ENV --> GEMINI_API
    
    STAGING_ENV --> STAGING_DB
    STAGING_ENV --> STAGING_STORAGE
    STAGING_ENV --> GEMINI_API
    STAGING_ENV --> EMAIL_SERVICE
    
    PROD_ENV --> PROD_DB
    PROD_ENV --> PROD_STORAGE
    PROD_ENV --> GEMINI_API
    PROD_ENV --> EMAIL_SERVICE
```

---

## 6. 監視・運用構成

### 6.1 監視システム構成

```mermaid
graph TB
    subgraph "Monitoring & Observability"
        subgraph "Application Monitoring"
            VERCEL_ANALYTICS[Vercel Analytics<br/>Performance Metrics]
            ERROR_TRACKING[Error Tracking<br/>Runtime Errors]
            PERFORMANCE[Performance Monitoring<br/>Core Web Vitals]
        end
        
        subgraph "Infrastructure Monitoring"
            SUPABASE_METRICS[Supabase Metrics<br/>Database Performance]
            API_METRICS[API Metrics<br/>Response Times]
            UPTIME[Uptime Monitoring<br/>Service Availability]
        end
        
        subgraph "Business Metrics"
            USER_ANALYTICS[User Analytics<br/>Usage Patterns]
            OCR_METRICS[OCR Metrics<br/>Processing Success Rate]
            AUDIT_METRICS[Audit Metrics<br/>Security Events]
        end
        
        subgraph "Alerting System"
            ALERT_RULES[Alert Rules<br/>Threshold Based]
            NOTIFICATION[Notification<br/>Email/Slack]
            ESCALATION[Escalation<br/>On-Call Rotation]
        end
    end
    
    subgraph "Logging System"
        subgraph "Application Logs"
            API_LOGS[API Logs<br/>Request/Response]
            ERROR_LOGS[Error Logs<br/>Application Errors]
            AUDIT_LOGS[Audit Logs<br/>Security Events]
        end
        
        subgraph "Infrastructure Logs"
            DB_LOGS[Database Logs<br/>Query Performance]
            STORAGE_LOGS[Storage Logs<br/>File Operations]
            AUTH_LOGS[Auth Logs<br/>Authentication Events]
        end
    end
    
    %% 監視フロー
    VERCEL_ANALYTICS --> ALERT_RULES
    SUPABASE_METRICS --> ALERT_RULES
    API_METRICS --> ALERT_RULES
    UPTIME --> ALERT_RULES
    
    ALERT_RULES --> NOTIFICATION
    NOTIFICATION --> ESCALATION
    
    API_LOGS --> ERROR_TRACKING
    ERROR_LOGS --> ERROR_TRACKING
    AUDIT_LOGS --> AUDIT_METRICS
    
    DB_LOGS --> SUPABASE_METRICS
    STORAGE_LOGS --> SUPABASE_METRICS
    AUTH_LOGS --> AUDIT_METRICS
```

### 6.2 バックアップ・災害復旧

```mermaid
graph TB
    subgraph "Backup Strategy"
        subgraph "Database Backup"
            DAILY_BACKUP[Daily Full Backup<br/>Automated]
            WAL_BACKUP[WAL Continuous Backup<br/>Point-in-Time Recovery]
            BACKUP_RETENTION[Backup Retention<br/>30 Days]
        end
        
        subgraph "File Backup"
            STORAGE_BACKUP[Storage Backup<br/>Supabase Storage]
            FILE_VERSIONING[File Versioning<br/>Version Control]
            REDUNDANCY[Geographic Redundancy<br/>Multi-Region]
        end
        
        subgraph "Application Backup"
            CODE_BACKUP[Code Repository<br/>GitHub]
            CONFIG_BACKUP[Configuration Backup<br/>Environment Variables]
            DEPLOYMENT_BACKUP[Deployment History<br/>Vercel Deployments]
        end
    end
    
    subgraph "Disaster Recovery"
        subgraph "Recovery Procedures"
            RTO[Recovery Time Objective<br/>4 Hours]
            RPO[Recovery Point Objective<br/>24 Hours]
            RUNBOOK[Disaster Recovery Runbook<br/>Step-by-Step Guide]
        end
        
        subgraph "Failover Strategy"
            DB_FAILOVER[Database Failover<br/>Read Replica Promotion]
            APP_FAILOVER[Application Failover<br/>Vercel Rollback]
            DNS_FAILOVER[DNS Failover<br/>Traffic Routing]
        end
    end
    
    %% バックアップフロー
    DAILY_BACKUP --> BACKUP_RETENTION
    WAL_BACKUP --> BACKUP_RETENTION
    STORAGE_BACKUP --> REDUNDANCY
    FILE_VERSIONING --> REDUNDANCY
    
    %% 復旧フロー
    BACKUP_RETENTION --> DB_FAILOVER
    REDUNDANCY --> DB_FAILOVER
    CODE_BACKUP --> APP_FAILOVER
    DEPLOYMENT_BACKUP --> APP_FAILOVER
    
    RTO --> RUNBOOK
    RPO --> RUNBOOK
    RUNBOOK --> DB_FAILOVER
    RUNBOOK --> APP_FAILOVER
    RUNBOOK --> DNS_FAILOVER
```

---

## 付録

### A. システム要件

#### A.1 非機能要件
- **可用性**: 90% (月間)
- **レスポンス時間**: 3秒以内 (画面表示)
- **同時接続数**: 5ユーザー (想定), 10ユーザー (最大)
- **ファイルサイズ制限**: 50MB
- **OCR処理時間**: 2分以内 (単一ファイル)

#### A.2 セキュリティ要件
- **認証**: JWT ベース認証
- **認可**: RBAC (4段階のロール)
- **暗号化**: TLS 1.3 (通信), AES-256 (保存)
- **監査**: 全操作の追跡可能性

### B. 技術的制約

#### B.1 プラットフォーム制約
- **フロントエンド**: Next.js 15 (App Router必須)
- **データベース**: PostgreSQL 15 (Supabase)
- **デプロイメント**: Vercel Platform
- **AI処理**: Google Gemini 2.0 Flash

#### B.2 開発制約
- **言語**: TypeScript (厳格な型チェック)
- **スタイリング**: Tailwind CSS + Shadcn/ui
- **状態管理**: Server State (最小限のクライアント状態)
- **テスト**: 単体テスト + 統合テスト

### C. 運用手順

#### C.1 デプロイメント手順
1. GitHub への Push
2. 自動 CI/CD パイプライン実行
3. ビルド・テスト実行
4. Vercel への自動デプロイ
5. ヘルスチェック確認

#### C.2 監視・アラート
- **レスポンス時間**: 5秒超過でアラート
- **エラー率**: 5%超過でアラート
- **データベース接続**: 接続失敗でアラート
- **OCR処理**: 失敗率20%超過でアラート

---

**文書管理**
- **作成者**: システムアーキテクチャチーム
- **レビュー日**: 2025年1月21日
- **承認者**: システムアーキテクト
- **次回レビュー予定**: 2025年4月21日














