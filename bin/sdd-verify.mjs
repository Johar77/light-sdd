#!/usr/bin/env node
import { main } from '../src/cli.mjs';

main('verify', process.argv.slice(2));
