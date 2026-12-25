import {connect} from './server.mjs'
const db = await connect(true)
await db.close()
console.log('Account tables ready')
