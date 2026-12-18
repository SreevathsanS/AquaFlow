$ErrorActionPreference='Stop'
Set-Location $PSScriptRoot
$env:JAVA_HOME=Join-Path $PSScriptRoot 'jdk\jdk-21.0.13.1+2'
$env:Path="$env:JAVA_HOME\bin;$env:Path"
$env:VITE_ANDROID_RELEASE='1'
try {
 & .\node_modules\.bin\vite.cmd build --mode live --outDir android-dist
 if($LASTEXITCODE){throw 'Web build failed'}
} finally {Remove-Item Env:VITE_ANDROID_RELEASE}
& .\node_modules\.bin\cap.cmd sync android
if($LASTEXITCODE){throw 'Android sync failed'}
Push-Location android
try{
 & .\gradlew.bat assembleRelease --max-workers=2 --console=plain > ..\release-build.log
 if($LASTEXITCODE){throw 'Release failed. See release-build.log'}
}finally{Pop-Location}
$dir=Join-Path $env:LOCALAPPDATA 'AquaFlow\Credentials'
$key=Join-Path $dir 'aquaflow-release.p12'
$pass=Join-Path $dir 'android-signing.pass'
if(!(Test-Path $pass) -and !(Test-Path $key)){
 $bytes=New-Object byte[] 32
 [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
 [IO.File]::WriteAllText($pass,[Convert]::ToBase64String($bytes))
}
if(!(Test-Path $key)){
 & keytool.exe -genkeypair -keystore $key -storetype PKCS12 -storepass:file $pass -alias aquaflow -keyalg RSA -keysize 3072 -validity 10000 -dname 'CN=AquaFlow Android'
 if($LASTEXITCODE){throw 'Key generation failed'}
}
$tools='.\sdk\build-tools\35.0.0'
$unsigned='android\app\build\outputs\apk\release\app-release-unsigned.apk'
& "$tools\zipalign.exe" -c -P 16 4 $unsigned
if($LASTEXITCODE){throw 'Check APK alignment'}
& "$tools\apksigner.bat" sign --ks $key --ks-key-alias aquaflow --ks-pass "file:$pass" --v4-signing-enabled false --out AquaFlow.apk $unsigned
if($LASTEXITCODE){throw 'Signing failed'}
& "$tools\apksigner.bat" verify --verbose AquaFlow.apk
if($LASTEXITCODE){throw 'Verification failed'}
Get-FileHash AquaFlow.apk


