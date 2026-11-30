    import express from 'express';
    import bcrypt from 'bcryptjs'; //library for hashing passwords
    import {pool} from '../db.js'; //connection with database


    // router is a mini-app that groups related routes together
    // so server.js attaches it under /api/auth, so '/regisiter' becomes /api/suth/register
    const router = express.Router();

    // REGISTER
    router.post('/register', async(req, res) => {
        const{username, email, password} = req.body; //browser sends in the request body
        try{
            const hash = await bcrypt.hash(password, 10); //password hashing
            
            //saving user in postgres. $1 $2 $3 are replaced by the values in the array
            await pool.query(
                'INSERT INTO users(username, email, password_hash) VALUES($1, $2, $3)',
                [username, email, hash]
            );

            res.status(201).json({message:'Registered'});
        } catch(err){
            if(err.code === '23505'){
                //23505 is postgres error code for UNIQUE role broken
                return res.status(409).json({error:'Username or email already taken'});
            }
            console.error(err); //printing error
            res.status(500).json({error: 'Server error'});
        }
    });

    // LOGIN
    router.post('/login', async (req, res) => {
        const{email, password} = req.body;
        try{
            //fin user with this email, result.rows is a list of matching rows
            const result = await pool.query('SELECT * FROM users WHERE email = $1', [email]);
            const user = result.rows[0]; //first match or undefined if no match at all


            //we hash what the user typed as password and compare it with the saved hash
            //user && makes sure that we only compare if the user exists
            //it looks familiar to TGT part of Kerberos auth in AD cuz both use the same pattern
            const ok = user && await bcrypt.compare(password, user.password_hash);
            if(!ok){
                return res.status(401).json({error: 'Wrong email or password'});
            }

            // we save user's id in their session
            //express-session (set up in server.js) keeps it on server and gives the
            //browser a cookie that points to it.
            //on next requests req.session.userId is still there
            req.session.userId = user.id;

            res.json({message: 'Logged in', user:{emailid: user.id, username:user.username}});
        } catch(err) {
            console.error(err);
            res.status(500).json({error: 'Server error'});
        }
    });


    // LOGOUT
    router.post('/logout', async(req, res) =>{
        //delete the session on the server, then remove cookie from browser
        req.session.destroy(() => {
            res.clearCookie('connect.sid'); //connect.sid is default cookie name of express-session
            res.json({message: 'Logged out'});
        });
    });

    //checks for who is logged in right now?
    router.get('/me', async(req, res) => {
        // chechking if there is no userId then nobody is logged in
        if(!req.session.userId){
            return res.status(401).json({error: 'Not logged in'});
        }

        try{
            //we select only username and email - not the password_hash
            const result = await pool.query(
            //so we get these 3 columns from users table for the row whose id is
            //equeal to req.session.userId
            //prevents SQL injection because we keep value separate from the SQL text
            'SELECT id, username, email FROM users WHERE id = $1',
            [req.session.userId]
            );
            res.json(result.rows[0]);
        } catch(err){
            console.error(err);
            res.status(500).json({error: 'Server error'})
        }
    });

    // lets server.json do: import authRoutes from './routes/auth.js'
    export default router;