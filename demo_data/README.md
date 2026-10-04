# Acadex Demo Data Pack

This folder adds a multidisciplinary demo dataset without changing Acadex's existing frontend/backend architecture.

## What it adds
- 36 demo student accounts
- 39 subjects across medicine & health, networking/IT, computing, accounting & finance, business, economics, humanities, arts & design, science, mathematics, education, and law
- Real local PDF files for study resources
- Real YouTube educational video URLs
- Real external educational/reference links
- Notes resources
- 72 community posts
- Hundreds of likes/comments/ratings
- Notifications in read and unread states
- A few moderation/report records for the admin dashboard

## Demo login
All generated demo accounts use:

`AcadexDemo123!`

Usernames are prefixed with `demo_`, for example `demo_aarav`.

## How to run
1. Make sure PostgreSQL is running and your normal Acadex `.env` is configured.
2. Make sure the extra tables in `DB/schema.sql` (`notifications`, `post_ratings`, `reports`) have been created.
3. Activate the same Python environment you use to run the Acadex backend.
4. From the `Backend` directory, run:

```bash
python demo_data/seed_demo_data.py
```

The script copies the actual PDFs into the same `Backend/uploads/user_<id>/subject_<id>/` structure your existing upload system uses, then inserts matching URLs into PostgreSQL.

Re-running the script is safe for the demo dataset: it removes users whose usernames begin with `demo_` and rebuilds them.

## Important
The PDFs in this pack are original concise study sheets prepared for demonstration. They are actual PDF files, not placeholder filenames. The video resources are external YouTube URLs; the links point to educational resources rather than fake files.
