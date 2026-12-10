# Collections and Relations (The Project's ER Diagram)

## 1. Database Overview

The Content Publishing Workflow System uses MongoDB to store user accounts, content submissions, publication status and review information.

The proposed database name is `content_publishing_workflow`.

This document explains the collections, their fields, the information embedded inside documents, and how collections refer to one another. It is the MongoDB version of an Entity Relationship (ER) diagram.

The database design is based on the FSD-28 assignment requirements:

- AUTHOR registration and login.
- EDITOR registration and login.
- Content draft creation.
- Content submission for review.
- Editor publication or rejection.
- Dynamic content-status retrieval.
- JWT-based authentication and role-based authorization.
- Permanent immutability of published content.

### Collections used

The proposed design has **2 core collections and 1 recommended optional collection**.

| Collection | Documents | Loaded from / Created by | What it holds |
|---|---:|---|---|
| `users` | Dynamic | Registration | AUTHOR and EDITOR accounts |
| `contents` | Dynamic | Content creation | Content title, body, author, status and review information |
| `audit_logs` | Dynamic | Important application actions | Who performed an action, what happened and when |

The document counts are not fixed because they depend on application usage. No sample document counts are assumed.

**Important:** `audit_logs` is a recommended enhancement for tracking activities. It is not explicitly mandatory in the assignment.

The design does not require separate collections for content reviews, counters, SLA settings or revoked tokens.

The reasons are explained below.

---

## 2. Why Each Collection Exists

Each collection answers a specific question that the application needs to answer.

### 2.1 `users`

**Purpose:**

Stores the accounts of people who use the Content Publishing Workflow System.

The application has two roles:

- AUTHOR
- EDITOR

The users collection answers:

- Who can log in?
- What is the user's role?
- Is the account active?
- Which user created a particular content item?
- Which editor reviewed a content submission?

**Without this collection:**

There would be no persistent user accounts, login credentials, or roles. The application would not be able to identify content authors or editors.

**Written when:**

- An AUTHOR registers.
- An EDITOR registers.
- Account details are updated.
- The last login timestamp is updated, if tracked.

**Read when:**

- A user logs in.
- JWT-protected APIs validate the user's permissions.
- The application retrieves a user's role.
- The application displays the author's details.
- The application identifies the editor who reviewed content.

### 2.2 `contents`

**Purpose:**

This is the **heart of the Content Publishing Workflow System**.

It stores the actual content and its complete current workflow state.

A content document contains:

- Title.
- Body.
- Author information.
- Current status.
- Submission timestamp.
- Publication timestamp.
- Review information.
- Creation and modification timestamps.

For example, an AUTHOR creates an article titled "Introduction to Artificial Intelligence".

Initially, its status is `DRAFT`.

When submitted, its status becomes `SUBMITTED`.

An EDITOR can then:

- Publish the content, changing its status to `PUBLISHED`.
- Reject the content, changing its status to `REJECTED`.

**Critical business rule:**

Once the content reaches `PUBLISHED`, it must not be edited.

The backend must reject every attempt to modify published content.

**Without this collection:**

There would be nowhere to permanently store the articles, their publication statuses or review decisions.

**Written when:**

- An AUTHOR creates content.
- An AUTHOR edits eligible content.
- An AUTHOR submits content.
- An EDITOR publishes content.
- An EDITOR rejects content.

**Read when:**

- AUTHORS view their own content.
- EDITORS view submitted content.
- Users view content details.
- The dashboard retrieves content statuses.
- The application checks whether content is eligible for editing.

### 2.3 `audit_logs` (Recommended)

**Purpose:**

Stores a record of important activities performed by users.

For example:

- An AUTHOR registers.
- An AUTHOR creates content.
- An AUTHOR submits content.
- An EDITOR publishes content.
- An EDITOR rejects content.

It helps identify who performed an action and when it happened.

**Without this collection:**

The primary content workflow would still work, but the application would not have a centralized record of its previous activities.

**Written when:**

After important actions, such as content creation, submission, publication and rejection.

**Read when:**

- An administrator or authorized user checks application activity.
- Developers investigate workflow issues.
- The application displays an activity history, if implemented.

**Design choice:** Audit logs are append-only. New records are added, but previous records are not modified or deleted during normal application operation.

---

## 3. Why Is the Review Information Embedded Instead of Stored Separately?

The `review` information is stored inside the corresponding content document.

For example, after an editor publishes an article:

```javascript
{
    title: "Introduction to Artificial Intelligence",
    status: "PUBLISHED",

    review: {
        outcome: "PUBLISHED",
        reviewedBy: {
            userId: ObjectId("..."),
            name: "Editor Name",
            role: "EDITOR"
        },
        reason: "Content approved for publication",
        reviewedAt: new Date()
    }
}
```

Why embed it?

- Each content item has at most one current/latest review object in the basic design.
- The review information belongs to that particular content.
- It is generally displayed together with the content.
- A separate collection and join are unnecessary for the basic workflow.

The review object is `null` until an editor reviews the content.

**What if the application supports multiple review rounds?**

If an AUTHOR can revise rejected content and submit it repeatedly, an embedded `reviewHistory` array can be added to preserve all previous review decisions.

That is an optional extension because the assignment does not explicitly specify multiple review rounds.

The current design stores the latest review in `review` and can use `audit_logs` to preserve previous actions.

---

## 4. The ER Diagram

### 4.1 How to read the diagram

A box represents either:

- A collection, represented using UPPER CASE.
- An embedded object, represented using lowercase.

Examples:

- `USERS` – MongoDB collection.
- `CONTENTS` – MongoDB collection.
- `AUDIT_LOGS` – recommended MongoDB collection.
- `author_ref` – embedded author reference.
- `content_review` – embedded review object.
- `reviewer_ref` – embedded reviewer reference.

**Solid line: Embedded relationship**

Information is stored inside the parent document. A separate query is not needed to retrieve the embedded information.

**Dashed line: Reference relationship**

A field stores an ID referring to a document in another collection.

To retrieve additional information, a second query or MongoDB `$lookup` may be required.

**Relationship symbols:**

| Symbol | Meaning |
|---|---|
| `||` | Exactly one |
| `o|` | Zero or one |
| `|{` | One or more |
| `o{` | Zero or more |

**Relationship cardinality:**

- `1:1` – One-to-one.
- `1:M` – One-to-many.
- `M:M` – Many-to-many.

**Abbreviations:**

- PK – Primary Key.
- FK – Foreign Key or reference.
- UK – Unique Key.

In MongoDB, `_id` is the primary identifier. References are maintained by the application rather than automatically enforced as relational foreign keys.

### 4.2 Mermaid ER Diagram Source

The following code represents the proposed database structure.

```mermaid
erDiagram

    USERS {
        ObjectId _id PK
        string name
        string email UK
        string passwordHash
        string role "AUTHOR or EDITOR"
        bool active
        date lastLoginAt
        date createdAt
        date updatedAt
    }

    CONTENTS {
        ObjectId _id PK
        string title
        string body
        string status "DRAFT SUBMITTED PUBLISHED REJECTED"
        object author FK "embedded author_ref"
        date submittedAt
        object review "embedded content_review"
        date publishedAt
        date createdAt
        date updatedAt
    }

    author_ref {
        ObjectId userId FK "users._id"
        string name "copy of users.name"
    }

    content_review {
        string outcome "PUBLISHED or REJECTED"
        object reviewedBy FK "embedded reviewer_ref"
        string reason
        date reviewedAt
    }

    reviewer_ref {
        ObjectId userId FK "users._id"
        string name "copy of users.name"
        string role "EDITOR"
    }

    AUDIT_LOGS {
        ObjectId _id PK
        string action
        object actor FK "userId email role"
        string entityType "USER CONTENT AUTH"
        string entityId
        object details
        date at
    }

    %% CONTENT EMBEDDING

    CONTENTS ||--|| author_ref : "1:1 embedded author"

    CONTENTS ||--o| content_review : "1:1 embedded review"

    content_review ||--|| reviewer_ref : "1:1 embedded reviewer"

    %% REFERENCES TO USERS

    USERS ||--o{ author_ref : "1:M author userId"

    USERS ||--o{ reviewer_ref : "1:M editor userId"

    %% AUDIT RELATIONSHIPS

    USERS ||--o{ AUDIT_LOGS : "1:M actor userId"

    CONTENTS ||--o{ AUDIT_LOGS : "1:M content activity"
```

**Diagram interpretation:**

- One user can create multiple content documents.
- Every content document has exactly one author.
- A content document can have zero or one latest review object.
- Each review object identifies one editor.
- One editor can review multiple content submissions.
- One user can generate multiple audit records.
- One content item can have multiple audit records.

Note that the `author_ref`, `content_review` and `reviewer_ref` boxes are embedded objects, not separate MongoDB collections.

---

## 5. Database Collection Fields Explained

### 5.1 USERS collection

```javascript
USERS {
    ObjectId _id PK
    string name
    string email UK
    string passwordHash
    string role
    bool active
    date lastLoginAt
    date createdAt
    date updatedAt
}
```

| Field | Data type | Description |
|---|---|---|
| `_id` | ObjectId | Unique identifier of the user |
| `name` | String | User's name |
| `email` | String | Unique email address, stored in lowercase |
| `passwordHash` | String | BCrypt-hashed password |
| `role` | String | AUTHOR or EDITOR |
| `active` | Boolean | Whether the account is active |
| `lastLoginAt` | Date | Last successful login time |
| `createdAt` | Date | Account creation timestamp |
| `updatedAt` | Date | Last account update timestamp |

**Important fields:**

`email` is unique so that two accounts cannot register using the same normalized email address.

`passwordHash` stores the hashed password rather than the original password.

`role` determines the permissions of the account.

`active` allows the application to disable access without deleting the account.

**Security consideration:**

EDITOR permissions must not be granted merely because a client sends `"role": "EDITOR"` in an unrestricted registration request. Editor role assignment should follow a trusted registration or invitation mechanism.

The password hash must never be returned in API responses.

### 5.2 CONTENTS collection

```javascript
CONTENTS {
    ObjectId _id PK
    string title
    string body
    string status
    object author FK
    date submittedAt
    object review
    date publishedAt
    date createdAt
    date updatedAt
}
```

| Field | Data type | Description |
|---|---|---|
| `_id` | ObjectId | Unique content identifier |
| `title` | String | Content title |
| `body` | String | Main content |
| `status` | String | Current workflow status |
| `author` | Object | Embedded author reference |
| `submittedAt` | Date | Time content was submitted |
| `review` | Object | Latest editor review information |
| `publishedAt` | Date | Publication timestamp |
| `createdAt` | Date | Content creation timestamp |
| `updatedAt` | Date | Last permitted update timestamp |

**Status values**

The proposed status values are:

| Status | Meaning |
|---|---|
| `DRAFT` | Content has been created but not submitted |
| `SUBMITTED` | Content has been submitted for editor review |
| `PUBLISHED` | Content has been approved and published |
| `REJECTED` | Editor has rejected the submission |

These are proposed enum values because the assignment specifies the workflow but not the exact database status names.

**author**

Stores the identity of the person who created the content.

**submittedAt**

Records when the author submitted the content.

**review**

Stores the editor's most recent review details.

It is `null` until the editor makes a decision.

**publishedAt**

Records the time the content was published.

**createdAt and updatedAt**

Maintain creation and permitted modification timestamps.

### 5.3 author_ref – Embedded author reference

```javascript
author_ref {
    ObjectId userId FK
    string name
}
```

This is not a separate collection.

It is stored inside the `CONTENTS` document.

Example:

```javascript
author: {
    userId: ObjectId("..."),
    name: "Author Name"
}
```

Why store both `userId` and `name`?

- `userId` establishes the reference to the actual user account.
- `name` is a copied display value.

The copied name allows the application to display the author's name without retrieving the corresponding user document every time.

The actual relationship is maintained through `userId`.

### 5.4 content_review – Embedded review object

```javascript
content_review {
    string outcome
    object reviewedBy FK
    string reason
    date reviewedAt
}
```

Stores the latest editor decision.

Fields:

**outcome**

Possible values:

- `PUBLISHED`
- `REJECTED`

**reviewedBy**

Identifies the editor who performed the review.

**reason**

Contains the editor's review remarks or rejection reason.

**reviewedAt**

Stores the time of the review.

Example:

```javascript
review: {
    outcome: "REJECTED",

    reviewedBy: {
        userId: ObjectId("..."),
        name: "Editor Name",
        role: "EDITOR"
    },

    reason: "Content requires additional information.",

    reviewedAt: new Date()
}
```

The review information is embedded within the content document.

### 5.5 reviewer_ref – Embedded reviewer reference

```javascript
reviewer_ref {
    ObjectId userId FK
    string name
    string role
}
```

Identifies the editor who reviewed the content.

Example:

```javascript
reviewedBy: {
    userId: ObjectId("..."),
    name: "Editor Name",
    role: "EDITOR"
}
```

It contains:

- `userId`: Link to the corresponding user.
- `name`: Copied editor name.
- `role`: Editor role.

### 5.6 AUDIT_LOGS collection

This is an optional collection recommended for tracking important activities.

```javascript
AUDIT_LOGS {
    ObjectId _id PK
    string action
    object actor FK
    string entityType
    string entityId
    object details
    date at
}
```

| Field | Data type | Description |
|---|---|---|
| `_id` | ObjectId | Unique audit record ID |
| `action` | String | Activity performed |
| `actor` | Object | User who performed the action |
| `entityType` | String | Type of affected entity |
| `entityId` | String | Identifier of the affected record |
| `details` | Object | Additional activity information |
| `at` | Date | Timestamp of the activity |

**action**

Possible examples:

- `USER_REGISTERED`
- `CONTENT_CREATED`
- `CONTENT_UPDATED`
- `CONTENT_SUBMITTED`
- `CONTENT_PUBLISHED`
- `CONTENT_REJECTED`
- `LOGIN_SUCCESS`

**actor**

Contains information about the person performing the action.

For example:

```javascript
actor: {
    userId: ObjectId("..."),
    email: "editor@example.com",
    role: "EDITOR"
}
```

**entityType**

Identifies the type of record involved.

Possible values:

- `USER`
- `CONTENT`
- `AUTH`

**entityId**

Identifies the affected user or content document.

**details**

Stores optional additional information.

**at**

Stores the timestamp of the event.

Audit records should be append-only so that previous activities remain available for investigation.

---

## 6. The Content Publishing Workflow

The database design supports the following workflow.

```text
AUTHOR REGISTERS / LOGS IN
            |
            v
      CREATE CONTENT
            |
            v
        DRAFT
            |
            v
    SUBMIT FOR REVIEW
            |
            v
       SUBMITTED
            |
            v
    EDITOR REVIEWS IT
            |
       +----+----+
       |         |
       v         v
    PUBLISH    REJECT
       |         |
       v         v
   PUBLISHED  REJECTED
       |
       v
 CONTENT BECOMES IMMUTABLE
```

**DRAFT**

The AUTHOR creates and saves content.

The content is stored in the database with the status `DRAFT`.

**SUBMITTED**

The AUTHOR submits the content for review.

The system changes the status to `SUBMITTED` and records `submittedAt`.

**PUBLISHED**

The EDITOR approves the submission.

The system updates the status to `PUBLISHED` and records `publishedAt` and review information.

**REJECTED**

The EDITOR rejects the submission.

The system updates the status to `REJECTED` and records the rejection reason.

The assignment does not explicitly specify whether rejected content can be edited and resubmitted. That behaviour should be decided during implementation. If supported, it must still be subject to the published-content immutability rule.

### Critical business rule: Published content must not be editable

This is the most important requirement of the assignment.

Once a document reaches:

```javascript
status: "PUBLISHED"
```

The backend must reject attempts to change its content.

For example, this must not be allowed:

```javascript
db.contents.updateOne(
    { _id: contentId },
    {
        $set: {
            title: "Modified Published Title"
        }
    }
);
```

A safer conditional update checks the current status:

```javascript
db.contents.updateOne(
    {
        _id: contentId,
        "author.userId": authorId,
        status: { $ne: "PUBLISHED" }
    },
    {
        $set: {
            title: newTitle,
            body: newBody,
            updatedAt: new Date()
        }
    }
);
```

If the content is already published, the filter does not match and the update does not happen.

The backend should check the matched document count and return an appropriate error.

For example, HTTP `409 Conflict` can be returned when the content has already been published.

**Important:** The actual application must enforce this rule in its backend service and update operations. Hiding the edit button in the frontend is not sufficient.

The published content must also not be modified through another update route.

---

## 7. Every Relationship, One Row Each

The database relationships can be summarized as follows.

| # | Relation | Type | Field | Kind | Cardinality |
|---|---|---|---|---|---|
| 1 | Users → Contents (Author) | 1:M | `contents.author.userId` | Extended reference | A content has exactly one author; a user can create zero or many contents |
| 2 | Contents → Review | 1:1 | `contents.review` | Embedded object | A content has zero or one latest review |
| 3 | Users → Reviews (Editor) | 1:M | `contents.review.reviewedBy.userId` | Reference inside embedded object | A review has one editor; an editor can review many contents |
| 4 | Contents → Author reference | 1:1 | `contents.author` | Embedded object | Every content has one author reference |
| 5 | Review → Reviewer reference | 1:1 | `review.reviewedBy` | Embedded object | Each review has one reviewer reference |
| 6 | Users → Audit Entries | 1:M | `audit_logs.actor.userId` | Reference | A user can generate multiple audit entries |
| 7 | Contents → Audit Entries | 1:M | `audit_logs.entityType` + `entityId` | Polymorphic reference | A content item can have multiple activity records |

Relationships 6 and 7 apply when the optional audit collection is implemented.

**Note:** The baseline design does not require a many-to-many relationship. It has one author per content and one latest review object per content.

If multiple editors can review the same content over repeated submission rounds, an embedded `reviewHistory` array can be introduced. That would provide a many-to-many relationship between users and contents through review history entries.

---

## 8. Understanding 1:1, 1:M and M:M in This Project

### 8.1 One-to-one (1:1)

Meaning:

One record is associated with at most one related record.

Example:

A content document and its latest review.

```text
CONTENTS
   |
   | 1:1
   |
CONTENT_REVIEW
```

Each content document has at most one latest review object.

In MongoDB, it is stored inside the content document:

```javascript
{
    title: "Introduction to AI",

    review: {
        outcome: "PUBLISHED",
        reason: "Approved"
    }
}
```

Before review:

```javascript
review: null
```

This is an embedded relationship.

No second collection or `$lookup` is necessary.

### 8.2 One-to-many (1:M)

Meaning:

One record in collection A can be associated with multiple records in collection B.

Example:

A user and the content articles they create.

```text
AUTHOR
  |
  |------ CONTENT 1
  |------ CONTENT 2
  |------ CONTENT 3
```

One author can create multiple content documents.

However, each content document has exactly one author.

MongoDB stores the reference inside each content document:

```javascript
author: {
    userId: ObjectId("..."),
    name: "Author Name"
}
```

### 8.3 One-to-many using embedded information

Example:

One content document and its review object.

The content contains one optional review object.

The review object is stored directly inside the content document.

This avoids creating an unnecessary separate collection.

### 8.4 Many-to-many (M:M)

The assignment does not require a many-to-many relationship in its basic workflow.

However, consider an extended system where:

- One content item can go through multiple review rounds.
- Multiple editors can review different submissions.
- One editor can review many content items.

Then:

```text
USERS                CONTENTS

Editor 1 ---------- Content 1
    |                  |
    |------------------|
                       |
Editor 2 --------------|
    |
    |---------------- Content 2
```

This would become M:M.

MongoDB could represent this through:

```javascript
reviewHistory: [
    {
        outcome: "REJECTED",
        reviewedBy: {
            userId: ObjectId("...")
        },
        reviewedAt: new Date(),
        reason: "Needs changes"
    },
    {
        outcome: "PUBLISHED",
        reviewedBy: {
            userId: ObjectId("...")
        },
        reviewedAt: new Date(),
        reason: "Approved"
    }
]
```

The embedded array acts like a junction structure because each entry records the relationship between one editor and one content review event.

This is an optional extension, not a mandatory assignment feature.

---

## 9. Rules of Thumb: Embed or Reference?

### Rule 1: Use embedding for 1:1 relationships

Example: Content and its latest review.

Why?

- There is at most one current review object.
- The review belongs to the content.
- It is usually displayed along with the content.
- No separate collection is required.

### Rule 2: Use references for 1:M relationships

Example: Users and the content they create.

One user may create many content documents.

Instead of embedding every content document inside the user, each content document stores the author's ID.

```javascript
author: {
    userId: ObjectId("..."),
    name: "Author Name"
}
```

This makes retrieving and filtering content by author easier.

### Rule 3: Use extended references when copied information is useful

The author and editor references contain:

- `userId`
- `name`
- `role`, where appropriate

The ID is the actual relationship.

The copied name helps display information without an additional query.

### Rule 4: Use separate collections for independently growing information

Example: Audit logs.

Audit records can grow continuously as more users create, submit, publish and reject content.

Therefore, storing them in a separate collection is preferable to continuously expanding every content document with unrelated application activities.

### Rule 5: Use embedded arrays when repeated records are small and belong to the parent

For example, a `reviewHistory` array can be embedded inside a content document if multiple review rounds are supported and the number of entries is controlled.

If the history grows without a practical limit, a separate `content_reviews` collection may become more suitable.

---

## 10. Embed or Reference: Why Each Choice?

| Data | Choice | Reason |
|---|---|---|
| Content author | Extended reference | Stores author ID and copied name |
| Latest review | Embedded object | One latest review per content item |
| Editor details | Extended reference | Identifies the editor and displays their name |
| Content body and title | Store in contents | Core content data belongs to the content document |
| Audit entries | Separate collection | They grow independently and cover the whole application |
| User accounts | Separate collection | Authentication and authorization are independent entities |

### SQL comparison

A relational version of this project could use:

1. `users`
2. `contents`
3. `audit_logs`
4. `content_reviews` (if reviews are maintained as separate records)

The core workflow requires `users` and `contents`. The audit table is optional, and a separate reviews table would be useful for multiple review rounds.

In SQL, the author relationship would normally use a foreign key:

```text
CONTENTS
--------
content_id
title
body
status
author_id

USERS
-----
user_id
name
email
role
```

The `author_id` field references `USERS.user_id`.

A JOIN can retrieve content with its author:

```sql
SELECT
    c.title,
    c.body,
    c.status,
    u.name AS author_name
FROM contents c
JOIN users u
ON c.author_id = u.user_id;
```

In MongoDB, the author reference is stored in the content document.

Using the embedded author name, a basic content listing can retrieve the author's display name without a join.

When additional user information is required, MongoDB provides `$lookup`.

---

## 11. Check the Relationships Yourself Using MongoDB

The following queries demonstrate how the relationships work.

Assume the database is named:

```javascript
use content_publishing_workflow
```

### 11.1 Follow a reference manually (two queries)

First, retrieve a content document and its author reference.

```javascript
const c = db.contents.findOne(
    { title: "Introduction to Artificial Intelligence" },
    { author: 1 }
);
```

Then retrieve the corresponding user account.

```javascript
db.users.findOne(
    { _id: c.author.userId },
    {
        _id: 0,
        name: 1,
        email: 1,
        role: 1
    }
);
```

This demonstrates how a content document refers to its creator through `author.userId`.

### 11.2 Follow the reference using `$lookup`

Instead of performing two queries, MongoDB can retrieve the author using an aggregation pipeline.

```javascript
db.contents.aggregate([
    {
        $match: {
            title: "Introduction to Artificial Intelligence"
        }
    },

    {
        $lookup: {
            from: "users",
            localField: "author.userId",
            foreignField: "_id",
            as: "authorDetails"
        }
    },

    {
        $project: {
            _id: 0,
            title: 1,
            status: 1,
            authorName: {
                $first: "$authorDetails.name"
            },
            authorEmail: {
                $first: "$authorDetails.email"
            }
        }
    }
]);
```

Explanation:

- `$match` finds the required content.
- `$lookup` retrieves the related user document.
- `from` identifies the users collection.
- `localField` identifies the author's ID in contents.
- `foreignField` identifies the corresponding user ID.
- `$project` selects the output fields.
- `$first` retrieves the first matching author detail.

### 11.3 One-to-many: How many contents has each user created?

```javascript
db.users.aggregate([
    {
        $lookup: {
            from: "contents",
            localField: "_id",
            foreignField: "author.userId",
            as: "authoredContents"
        }
    },

    {
        $project: {
            _id: 0,
            name: 1,
            role: 1,
            contentCount: {
                $size: "$authoredContents"
            }
        }
    },

    {
        $sort: {
            contentCount: -1,
            name: 1
        }
    }
]);
```

Explanation:

**`$lookup`**

Matches every user with the content documents they created.

**`$size`**

Counts the number of documents in the `authoredContents` array.

**`$sort`**

Orders users by content count, highest first.

This query also displays users who have not created any content, with a count of zero.

### 11.4 Retrieve all submitted content for EDITORS

An EDITOR needs to see content awaiting review.

```javascript
db.contents.find(
    {
        status: "SUBMITTED"
    },
    {
        title: 1,
        author: 1,
        submittedAt: 1,
        status: 1
    }
).sort({
    submittedAt: 1
});
```

This retrieves content whose current status is `SUBMITTED`.

The editor dashboard can use this query to populate the review queue.

### 11.5 Retrieve all content belonging to one AUTHOR

```javascript
db.contents.find({
    "author.userId": ObjectId("AUTHOR_USER_ID")
});
```

This demonstrates how the application retrieves an author's own content.

In actual backend code, `AUTHOR_USER_ID` should come from the authenticated JWT identity after verification, not from an untrusted client-supplied value.

### 11.6 Retrieve published content

```javascript
db.contents.find({
    status: "PUBLISHED"
});
```

This retrieves content that has been published.

The application can use the status field to dynamically determine what content should be displayed as published.

### 11.7 Retrieve the audit trail of one content item

This example applies when the optional `audit_logs` collection is implemented.

```javascript
db.audit_logs.find(
    {
        entityType: "CONTENT",
        entityId: "CONTENT_OBJECT_ID"
    },
    {
        _id: 0,
        action: 1,
        actor: 1,
        details: 1,
        at: 1
    }
).sort({
    at: 1
});
```

This retrieves the activity records for one content item in chronological order.

### 11.8 Integrity check: Find content with broken author references

MongoDB does not automatically enforce foreign keys like a relational database.

Therefore, we can verify that every content author's ID exists in the users collection.

```javascript
db.contents.aggregate([
    {
        $lookup: {
            from: "users",
            localField: "author.userId",
            foreignField: "_id",
            as: "matchedUser"
        }
    },

    {
        $match: {
            matchedUser: {
                $size: 0
            }
        }
    },

    {
        $count: "brokenAuthorLinks"
    }
]);
```

Explanation:

1. `$lookup` searches the users collection for each content author's ID.
2. `$match` identifies documents with an empty matching-user array.
3. `$count` counts the broken references.

If the result contains no documents, there are no broken author references in the checked content documents.

If the result is:

```javascript
{
    brokenAuthorLinks: 2
}
```

It means two content documents refer to author IDs that do not exist in the users collection.

---

## 12. Important Security and Data Integrity Considerations

### 12.1 JWT authentication

The project requires JWT-based authentication.

The `users` collection stores the user account and password hash.

After successful login, the backend issues a JWT.

For protected API requests:

1. The client sends the JWT.
2. The backend verifies the token.
3. The backend identifies the authenticated user.
4. The backend checks the user's role.
5. The backend permits or rejects the operation.

JWT itself does not require a separate MongoDB collection when using stateless authentication.

If the implementation later introduces token revocation or refresh-token storage, additional collections may be considered.

### 12.2 Role-based authorization

| Operation | AUTHOR | EDITOR |
|---|---|---|
| Register | Allowed | Allowed through a trusted role-assignment process |
| Login | Allowed | Allowed |
| Create content | Allowed | Not required by assignment |
| View own content | Allowed | Not required by assignment |
| View submitted content for review | Not required | Allowed |
| Publish content | Not allowed | Allowed |
| Reject content | Not allowed | Allowed |
| Edit published content | Not allowed | Not allowed |

The backend must enforce these restrictions.

Frontend route protection is useful for user experience but is not a replacement for backend authorization.

### 12.3 Published-content immutability

This is the critical business rule.

A published content document must remain unchanged.

The backend should check the current database status before accepting an update.

A frontend check alone is insufficient because a user can send API requests directly without using the frontend interface.

Use conditional database updates and appropriate backend validation to prevent changes after publication.

### 12.4 User account integrity

Users should generally be deactivated instead of permanently deleted when their accounts are no longer allowed to access the system.

For example, deleting an AUTHOR account could leave historical content documents with references to a missing user.

Keeping the user document preserves the relationship and historical attribution.

### 12.5 Environment variables

Sensitive configuration should not be hard-coded.

Examples:

- Database connection string.
- JWT secret.
- Token expiration configuration.
- Server configuration.

These should be obtained from environment variables.

They do not need separate collections in MongoDB.

---

## 13. Final Database Design Summary

| Component | Storage | Required status |
|---|---|---|
| User accounts | `users` | Mandatory |
| Content information | `contents` | Mandatory |
| Author details | Embedded `author` object | Proposed design |
| Latest editor decision | Embedded `review` object | Proposed design |
| Editor information | Embedded `review.reviewedBy` object | Proposed design |
| Application activity history | `audit_logs` | Optional enhancement |
| JWT authentication | Token generation and verification in backend | Mandatory |
| Published-content protection | Backend and conditional database update logic | Mandatory |
| Environment configuration | Environment variables | Mandatory |

### Why the design does not include the other collections from the reference project

The original approval workflow uses six collections, but its additional collections solve different problems.

| Original approval workflow | Required in this project? | Reason |
|---|---|---|
| `users` | Yes | Both AUTHOR and EDITOR accounts are required |
| `requests` | No | The actual content itself is stored in `contents` |
| `audit_logs` | Optional | Useful for tracking content activities |
| `workflow_config` | No | No configurable SLA, active-request limits or automatic closure settings are specified |
| `counters` | No | MongoDB ObjectId is sufficient as the content identifier |
| `revoked_tokens` | No | Stateless JWT authentication does not require a token collection |

The main difference is that the Content Publishing Workflow System has a simpler workflow and does not require all the additional mechanisms used by the approval workflow.

---

## 14. Overall Understanding

The proposed database design uses two core MongoDB collections:

**`users`** stores who can access the system and whether the account is an AUTHOR or EDITOR.

**`contents`** stores the content itself, its author, current status, submission information and editor review details.

The optional **`audit_logs`** collection records important application activities.

The major relationships are:

1. Users → Contents (Author): 1:M.
2. Contents → Review: 1:1.
3. Users → Review (Editor): 1:M.
4. Users → Audit Logs: 1:M (optional).
5. Contents → Audit Logs: 1:M (optional).

The most important implementation requirement is that a content document must become immutable once its status changes to `PUBLISHED`.

The database must persist all actual application data. The frontend and backend must communicate with the database rather than relying on hardcoded or in-memory content.

**This design directly addresses the FSD-28 assignment's core requirements while keeping the database structure simple enough to implement and explain.**
