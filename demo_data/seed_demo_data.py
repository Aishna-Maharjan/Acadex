#!/usr/bin/env python3
"""Populate an existing Acadex PostgreSQL database with rich demo data.

Run from Backend's Python environment:
    python demo_data/seed_demo_data.py

All demo accounts use the password: AcadexDemo123!
This script only creates users whose usernames start with demo_. Re-running it
removes the previous demo dataset first, then rebuilds it.
"""
from __future__ import annotations
import os, shutil, random, re
from pathlib import Path
from urllib.parse import urljoin
import psycopg2
from pwdlib import PasswordHash
from dotenv import load_dotenv
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / "Backend" / ".env")
BASE = Path(__file__).resolve().parents[1]
PDF_DIR = Path(__file__).resolve().parent / 'pdfs'
UPLOAD_DIR = BASE / 'Backend' / 'uploads'
PUBLIC_BASE_URL = os.getenv('PUBLIC_BASE_URL', 'http://127.0.0.1:8000').rstrip('/')
PASSWORD = 'AcadexDemo123!'
DEMO_PREFIX = 'demo_'
random.seed(42)
hasher = PasswordHash.recommended()

USERS = [
('Aarav Sharma','aarav'),('Saanvi Karki','saanvi'),('Rohan Adhikari','rohan'),('Anisha Gurung','anisha'),('Bibek Shrestha','bibek'),('Prakriti Rai','prakriti'),('Nischal Thapa','nischal'),('Aayusha KC','aayusha'),('Sujan Tamang','sujan'),('Elina Bhandari','elina'),('Roshan Poudel','roshan'),('Kritika Joshi','kritika'),('Aashish Lama','aashish'),('Sneha Maharjan','sneha'),('Niraj Shakya','niraj'),('Sushmita Koirala','sushmita'),('Samir Basnet','samir'),('Anu Shrestha','anu'),('Prabin Gurung','prabin'),('Riya Thapa','riya'),('Kiran Magar','kiran'),('Mina Rai','mina'),('Sagar Bista','sagar'),('Nisha KC','nisha'),('Roshan Maharjan','roshanm'),('Puja Adhikari','puja'),('Dipesh Joshi','dipesh'),('Aarati Tamang','aarati'),('Manish Shrestha','manish'),('Kabita Gurung','kabita'),('Suman Rai','suman'),('Srijana Karki','srijana'),('Bimal Thapa','bimal'),('Isha Poudel','isha'),('Ashim Lama','ashim'),('Sonia Shakya','sonia'),
]
SUBJECTS = [
('Medicine & Health','Human Anatomy & Physiology'),('Medicine & Health','Public Health'),('Medicine & Health','Nutrition'),('Medicine & Health','Medical Terminology'),
('Networking & IT','Computer Networks'),('Networking & IT','Network Security'),('Networking & IT','Database Management'),('Networking & IT','Web Technology'),
('Computing','Python Programming'),('Computing','Software Engineering'),('Accounting & Finance','Financial Accounting'),('Accounting & Finance','Cost Accounting'),('Accounting & Finance','Corporate Finance'),('Accounting & Finance','Auditing'),
('Business & Management','Principles of Management'),('Business & Management','Marketing Management'),('Business & Management','Entrepreneurship'),('Business & Management','Human Resource Management'),
('Economics','Microeconomics'),('Economics','Macroeconomics'),('Humanities','World History'),('Humanities','Sociology'),('Humanities','Psychology'),('Humanities','English Literature'),('Humanities','Philosophy'),('Humanities','Political Science'),
('Arts & Design','Art History'),('Arts & Design','Graphic Design'),('Arts & Design','Drawing & Illustration'),('Arts & Design','UI/UX Design'),('Science','Biology'),('Science','Chemistry'),('Science','Physics'),('Science','Environmental Science'),('Mathematics','Calculus'),('Mathematics','Statistics'),('Education','Educational Psychology'),('Education','Research Methods'),('Law & Society','Introduction to Law')]

VIDEOS = {
'Human Anatomy & Physiology':'https://www.youtube.com/watch?v=v43ej5lCeBo',
'Psychology':'https://www.youtube.com/watch?v=vo4pMVb0R6M',
'Sociology':'https://www.youtube.com/watch?v=YnCJU6PaCio',
'World History':'https://www.youtube.com/watch?v=zhL5DCizj5c',
'Computer Networks':'https://www.youtube.com/watch?v=AYgXr1dynKU',
'Network Security':'https://www.youtube.com/watch?v=AYgXr1dynKU',
}
LINKS = {
'Human Anatomy & Physiology':'https://www.khanacademy.org/science/health-and-medicine',
'Public Health':'https://www.who.int/health-topics',
'Nutrition':'https://www.who.int/health-topics/healthy-diet',
'Computer Networks':'https://www.cloudflare.com/learning/network-layer/what-is-a-computer-network/',
'Network Security':'https://www.cisa.gov/topics/cyber-threats-and-advisories',
'Database Management':'https://www.postgresql.org/docs/current/tutorial.html',
'Web Technology':'https://developer.mozilla.org/en-US/docs/Learn',
'Python Programming':'https://docs.python.org/3/tutorial/',
'Software Engineering':'https://www.computer.org/education/bodies-of-knowledge/software-engineering',
'Financial Accounting':'https://www.accountingcoach.com/',
'Microeconomics':'https://openstax.org/details/books/principles-economics-3e',
'Macroeconomics':'https://openstax.org/details/books/principles-economics-3e',
'Biology':'https://openstax.org/details/books/biology-2e',
'Chemistry':'https://openstax.org/details/books/chemistry-2e',
'Physics':'https://openstax.org/details/books/physics-2e',
'Calculus':'https://openstax.org/details/books/calculus-volume-1',
'Statistics':'https://openstax.org/details/books/introductory-statistics-2e',
'Environmental Science':'https://www.epa.gov/education',
'Psychology':'https://openstax.org/details/books/psychology-2e',
'Sociology':'https://openstax.org/details/books/introduction-sociology-3e',
'Art History':'https://www.khanacademy.org/humanities/art-history',
'Graphic Design':'https://www.canva.com/learn/design/',
'UI/UX Design':'https://www.nngroup.com/articles/',
'Introduction to Law':'https://www.law.cornell.edu/wex',
}

def conn():
    return psycopg2.connect(host=os.getenv('DB_HOST'), port=os.getenv('DB_PORT'), dbname=os.getenv('DB_NAME'), user=os.getenv('DB_USER'), password=os.getenv('DB_PASSWORD'))

def clean_previous(cur):
    cur.execute("SELECT id FROM users WHERE username LIKE %s", (DEMO_PREFIX+'%',))
    ids = [r[0] for r in cur.fetchall()]
    if not ids: return
    # Remove children explicitly so this works even if older foreign keys lack CASCADE.
    cur.execute("DELETE FROM notifications WHERE user_id = ANY(%s) OR sender_id = ANY(%s)", (ids, ids))
    cur.execute("DELETE FROM post_ratings WHERE user_id = ANY(%s)", (ids,))
    cur.execute("DELETE FROM reports WHERE reporter_id = ANY(%s)", (ids,))
    cur.execute("DELETE FROM comments WHERE user_id = ANY(%s)", (ids,))
    cur.execute("DELETE FROM post_likes WHERE user_id = ANY(%s)", (ids,))
    cur.execute("DELETE FROM resources WHERE subject_id IN (SELECT id FROM subjects WHERE user_id = ANY(%s))", (ids,))
    cur.execute("DELETE FROM subjects WHERE user_id = ANY(%s)", (ids,))
    cur.execute("DELETE FROM community_posts WHERE user_id = ANY(%s)", (ids,))
    cur.execute("DELETE FROM users WHERE id = ANY(%s)", (ids,))
    for uid in ids:
        shutil.rmtree(UPLOAD_DIR / f'user_{uid}', ignore_errors=True)

def main():
    c = conn(); cur = c.cursor()
    try:
        clean_previous(cur)
        user_ids=[]
        for name, base in USERS:
            username = DEMO_PREFIX + base
            email = username + '@acadex.demo'
            cur.execute("INSERT INTO users (name, username, email, password_hash) VALUES (%s,%s,%s,%s) RETURNING id", (name, username, email, hasher.hash(PASSWORD)))
            user_ids.append(cur.fetchone()[0])
        subject_rows=[]
        for idx,(category,name) in enumerate(SUBJECTS):
            uid=user_ids[idx % len(user_ids)]
            desc=f'{name} study materials in the {category} area. Notes, videos, links, and revision resources shared through Acadex.'
            cur.execute("INSERT INTO subjects (user_id,name,description) VALUES (%s,%s,%s) RETURNING id,user_id,name", (uid,name,desc))
            subject_rows.append(cur.fetchone())
        # Resource mix: real local PDFs + real web links/videos + native Notes.
        pdfs=list(PDF_DIR.glob('*.pdf'))
        for i,(sid,uid,sname) in enumerate(subject_rows):
            choices=[]
            matching=[p for p in pdfs if re.sub(r'[^a-z0-9]+','_',sname.lower()).strip('_') in p.stem]
            if matching: choices.append(('PDF', matching[0]))
            if sname in VIDEOS: choices.append(('Video', VIDEOS[sname]))
            if sname in LINKS: choices.append(('LINK', LINKS[sname]))
            choices.append(('Notes', None))
            for j,(rtype,payload) in enumerate(choices):
                title = f'{sname} — ' + {'PDF':'Study Notes PDF','Video':'Video Lecture','LINK':'Reference Link','Notes':'Quick Revision Notes'}[rtype]
                desc = f'Curated {rtype.lower()} resource for {sname}. Suitable for revision and introductory study.'
                url=''
                if rtype=='PDF':
                    target=UPLOAD_DIR/f'user_{uid}'/f'subject_{sid}'/payload.name
                    target.parent.mkdir(parents=True,exist_ok=True); shutil.copy2(payload,target)
                    url=f'{PUBLIC_BASE_URL}/uploads/user_{uid}/subject_{sid}/{payload.name}'
                elif rtype in ('Video','LINK'):
                    url=payload
                cur.execute("INSERT INTO resources (subject_id,title,description,resource_type,resource_url) VALUES (%s,%s,%s,%s,%s)", (sid,title,desc,rtype,url))
        # Extra notes/resources for every subject, giving the platform more depth.
        for i,(sid,uid,sname) in enumerate(subject_rows):
            for n in range(2):
                cur.execute("INSERT INTO resources (subject_id,title,description,resource_type,resource_url) VALUES (%s,%s,%s,%s,%s)", (sid,f'{sname} — Revision Point {n+1}',f'Concise revision notes for {sname}. Focus on definitions, examples, and exam-oriented recall.', 'Notes',''))
        # Community posts across all users.
        post_ids=[]
        post_templates=[
            ('What helped you understand this topic?','I found it useful to connect the theory with a small real-world example. What study method worked for you?','Notes',''),
            ('Sharing a useful study resource','Adding this to my revision list because the explanation is clear and easy to revisit.','LINK','https://openstax.org/'),
            ('Exam revision discussion','What are the most important concepts you would revise first for this subject?','Notes',''),
            ('Resource recommendation','This is a good starting point before moving to more advanced material.','LINK','https://www.khanacademy.org/'),
        ]
        for i in range(72):
            uid=user_ids[i % len(user_ids)]
            t,d,rt,ru=post_templates[i%len(post_templates)]
            cur.execute("INSERT INTO community_posts (user_id,title,description,resource_type,resource_url) VALUES (%s,%s,%s,%s,%s) RETURNING id", (uid, f'{t} — {SUBJECTS[i%len(SUBJECTS)][1]}', d, rt, ru))
            post_ids.append(cur.fetchone()[0])
        # Likes, comments, ratings, notifications.
        for i,pid in enumerate(post_ids):
            owner=user_ids[i % len(user_ids)]
            reactors=[u for u in user_ids if u!=owner]
            for uid in random.sample(reactors, min(5, len(reactors))):
                cur.execute("INSERT INTO post_likes (post_id,user_id) VALUES (%s,%s) ON CONFLICT (post_id,user_id) DO NOTHING", (pid,uid))
            for k,uid in enumerate(random.sample(reactors, min(3,len(reactors)))):
                cur.execute("INSERT INTO comments (post_id,user_id,comment) VALUES (%s,%s,%s)", (pid,uid,random.choice(['This made the topic much easier to understand.','Thanks for sharing this resource!','I am adding this to my revision list.','Does anyone have another example for this concept?'])))
            for uid in random.sample(reactors, min(4,len(reactors))):
                cur.execute("INSERT INTO post_ratings (post_id,user_id,rating) VALUES (%s,%s,%s) ON CONFLICT (post_id,user_id) DO NOTHING", (pid,uid,random.randint(3,5)))
        # A realistic set of notifications, including unread and read examples.
        for i in range(90):
            recipient=user_ids[(i+3)%len(user_ids)]; sender=user_ids[i%len(user_ids)]
            if recipient==sender: sender=user_ids[(i+1)%len(user_ids)]
            pid=post_ids[i%len(post_ids)]
            typ=['like','comment','rating'][i%3]
            msg={'like':'Someone liked your post.','comment':'Someone commented on your post.','rating':'Someone rated your post.'}[typ]
            cur.execute("INSERT INTO notifications (user_id,sender_id,type,message,post_id,is_read) VALUES (%s,%s,%s,%s,%s,%s)", (recipient,sender,typ,msg,pid,(i%4!=0)))
        # A few moderation records for the admin dashboard; these are harmless demo examples.
        for i in range(6):
            pid=post_ids[(i*7)%len(post_ids)]; reporter=user_ids[(i+8)%len(user_ids)]
            cur.execute("INSERT INTO reports (post_id,reporter_id,reason,details,status) VALUES (%s,%s,%s,%s,%s) ON CONFLICT (post_id,reporter_id) DO NOTHING", (pid,reporter,'other','Demo moderation record for testing the admin workflow.',['pending','resolved','dismissed'][i%3]))
        c.commit()
        print('Acadex demo data seeded successfully.')
        print(f'Users: {len(user_ids)} | Subjects: {len(subject_rows)} | Community posts: {len(post_ids)}')
        print('Demo login password for every demo account:', PASSWORD)
        print('Demo usernames start with:', DEMO_PREFIX)
    except Exception:
        c.rollback(); raise
    finally:
        cur.close(); c.close()

if __name__=='__main__': main()
