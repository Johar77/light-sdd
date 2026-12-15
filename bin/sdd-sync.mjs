#!/usr/bin/env node
import { main } from '../src/cli.mjs';

main('sync', process.argv.slice(2));
