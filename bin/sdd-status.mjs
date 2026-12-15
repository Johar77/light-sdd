#!/usr/bin/env node
import { main } from '../src/cli.mjs';

main('status', process.argv.slice(2));
