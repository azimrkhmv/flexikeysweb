# client_log
One line in the server's log when a page stayed on "Still loading" in somebody's browser.
- Address: POST /client-log, signed in or not, at most 10 a minute from one ip address (counted in Redis).
- Nothing goes into the database, and the line does not say who it was: ids in the path are replaced (`service.clean_path`).
- To read it: the lines "client slow_load" in the server's log.
