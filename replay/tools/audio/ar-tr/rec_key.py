import hashlib
key=lambda l,x:f"rec/{l}/{hashlib.md5(x.encode()).hexdigest()[:16]}.wav"
