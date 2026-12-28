// Only the local workstation user can open the sales desk. Keep the token out of stdout.
import {readFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
const port=Number(process.env.PORT || 4271)
const key=readFileSync('scratch/desk-'+port,'utf8')
execFileSync('/usr/bin/open',['http://127.0.0.1:'+port+'/#desk='+key])
