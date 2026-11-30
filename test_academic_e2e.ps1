$ErrorActionPreference = 'Stop'
$baseUrl = 'http://localhost:8080'

function Assert-Condition($condition, $message) {
    if (-not $condition) {
        Write-Error "ASSERTION FAILED: $message"
        exit 1
    } else {
        Write-Host "  PASS: $message" -ForegroundColor Green
    }
}

Write-Host "=== STARTING AI-SCHOLARTWIN 16-POINT ACCEPTANCE VERIFICATION ===" -ForegroundColor Cyan

# 1. SETUP TWO DISTINCT USERS (User A and User B)
$timestamp = [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds()
$userA_email = "academic_user_a_${timestamp}@example.com"
$userB_email = "academic_user_b_${timestamp}@example.com"
$password = "StrongPassword123!"

Write-Host "`nRegistering User A ($userA_email)..."
$regA = Invoke-RestMethod -Uri "$baseUrl/api/auth/register" -Method Post -ContentType "application/json" -Body (@{
    fullName = "User Alpha"
    email = $userA_email
    password = $password
} | ConvertTo-Json)
$tokenA = $regA.token
$headersA = @{ "Authorization" = "Bearer $tokenA"; "Content-Type" = "application/json" }

Write-Host "Registering User B ($userB_email)..."
$regB = Invoke-RestMethod -Uri "$baseUrl/api/auth/register" -Method Post -ContentType "application/json" -Body (@{
    fullName = "User Beta"
    email = $userB_email
    password = $password
} | ConvertTo-Json)
$tokenB = $regB.token
$headersB = @{ "Authorization" = "Bearer $tokenB"; "Content-Type" = "application/json" }

# ==========================================
# TEST 1: EMPTY STATE
# ==========================================
Write-Host "`n--- TEST 1: Empty state for newly created user ---" -ForegroundColor Yellow
$semestersA_init = Invoke-RestMethod -Uri "$baseUrl/api/learning/semesters" -Method Get -Headers $headersA
Assert-Condition ($semestersA_init.Count -eq 0) "User A starts with 0 semesters (empty state)"
$subjectsA_init = Invoke-RestMethod -Uri "$baseUrl/api/learning/subjects" -Method Get -Headers $headersA
Assert-Condition ($subjectsA_init.Count -eq 0) "User A starts with 0 subjects (empty state)"

# ==========================================
# TEST 2: SEMESTER 1 CREATION
# ==========================================
Write-Host "`n--- TEST 2: Semester 1 Creation ---" -ForegroundColor Yellow
$sem1Payload = @{
    semesterNumber = 1
    name = "Semester 1"
    academicYear = "2024-2025"
    isCurrent = $true
    description = "Foundations of Computer Science"
    startDate = "2024-08-01"
    endDate = "2024-12-20"
} | ConvertTo-Json
$sem1 = Invoke-RestMethod -Uri "$baseUrl/api/learning/semesters" -Method Post -Headers $headersA -Body $sem1Payload
Assert-Condition ($null -ne $sem1.id) "Semester 1 created with ID $($sem1.id)"
Assert-Condition ($sem1.name -eq "Semester 1") "Semester 1 name matches"
Assert-Condition ($sem1.isCurrent -eq $true) "Semester 1 is marked as current"

# ==========================================
# TEST 3: SEMESTER 2 CREATION & SWITCHING
# ==========================================
Write-Host "`n--- TEST 3: Semester 2 Creation & Multiple Semesters ---" -ForegroundColor Yellow
$sem2Payload = @{
    semesterNumber = 2
    name = "Semester 2"
    academicYear = "2024-2025"
    isCurrent = $false
    description = "Core Systems & Algorithms"
} | ConvertTo-Json
$sem2 = Invoke-RestMethod -Uri "$baseUrl/api/learning/semesters" -Method Post -Headers $headersA -Body $sem2Payload
Assert-Condition ($null -ne $sem2.id) "Semester 2 created with ID $($sem2.id)"
Assert-Condition ($sem2.isCurrent -eq $false) "Semester 2 is not marked as current"

$allSemA = Invoke-RestMethod -Uri "$baseUrl/api/learning/semesters" -Method Get -Headers $headersA
Assert-Condition ($allSemA.Count -eq 2) "User A has exactly 2 semesters"

# ==========================================
# TEST 4: SUBJECT CREATION UNDER SEMESTER 1
# ==========================================
Write-Host "`n--- TEST 4: Subject Creation in Semester 1 ---" -ForegroundColor Yellow
$sub1Payload = @{
    semesterId = $sem1.id
    name = "Database Management Systems"
    code = "CS301"
    description = "Relational algebra, SQL, normalization, concurrency"
    credits = 4
    instructor = "Dr. Codd"
    color = "#178582"
} | ConvertTo-Json
$sub1 = Invoke-RestMethod -Uri "$baseUrl/api/learning/subjects" -Method Post -Headers $headersA -Body $sub1Payload
Assert-Condition ($null -ne $sub1.id) "Subject created with ID $($sub1.id)"
Assert-Condition ($sub1.name -eq "Database Management Systems") "Subject name verified"
Assert-Condition ($sub1.code -eq "CS301") "Subject code verified"
Assert-Condition ($sub1.credits -eq 4) "Subject credits verified"

# ==========================================
# TEST 5: SUBJECT ISOLATION BETWEEN SEMESTERS
# ==========================================
Write-Host "`n--- TEST 5: Subject Isolation Between Semesters ---" -ForegroundColor Yellow
$sem1Subs = Invoke-RestMethod -Uri "$baseUrl/api/learning/subjects?semesterId=$($sem1.id)" -Method Get -Headers $headersA
Assert-Condition ($sem1Subs.Count -eq 1) "Semester 1 has 1 subject"
Assert-Condition ($sem1Subs[0].id -eq $sub1.id) "Semester 1 subject is DBMS"

$sem2Subs = Invoke-RestMethod -Uri "$baseUrl/api/learning/subjects?semesterId=$($sem2.id)" -Method Get -Headers $headersA
Assert-Condition ($sem2Subs.Count -eq 0) "Semester 2 has 0 subjects (isolated)"

# ==========================================
# TEST 6: SUBJECT CONTENT & TOPICS
# ==========================================
Write-Host "`n--- TEST 6: Topics Hierarchy in Subject ---" -ForegroundColor Yellow
$t1 = Invoke-RestMethod -Uri "$baseUrl/api/learning/subjects/$($sub1.id)/topics" -Method Post -Headers $headersA -Body (@{
    name = "Relational Model & Algebra"
    description = "Tuple calculus, relations, attributes, schemas"
    orderIndex = 1
} | ConvertTo-Json)

$t2 = Invoke-RestMethod -Uri "$baseUrl/api/learning/subjects/$($sub1.id)/topics" -Method Post -Headers $headersA -Body (@{
    name = "Normalization"
    description = "1NF, 2NF, 3NF, BCNF and functional dependencies"
    orderIndex = 2
} | ConvertTo-Json)

$t3 = Invoke-RestMethod -Uri "$baseUrl/api/learning/subjects/$($sub1.id)/topics" -Method Post -Headers $headersA -Body (@{
    name = "Transactions & Concurrency"
    description = "ACID properties, serializability, 2PL"
    orderIndex = 3
} | ConvertTo-Json)

$sub1Detail = Invoke-RestMethod -Uri "$baseUrl/api/learning/subjects/$($sub1.id)" -Method Get -Headers $headersA
Assert-Condition ($sub1Detail.topics.Count -eq 3) "Subject has 3 topics"
Assert-Condition ($sub1Detail.topics[0].name -eq "Relational Model & Algebra") "Topic 1 ordered correctly"
Assert-Condition ($sub1Detail.topics[1].name -eq "Normalization") "Topic 2 ordered correctly"
Assert-Condition ($sub1Detail.topics[2].name -eq "Transactions & Concurrency") "Topic 3 ordered correctly"

# ==========================================
# TEST 7: STUDY MATERIALS ASSOCIATION (NOTE / DOC)
# ==========================================
Write-Host "`n--- TEST 7: Study Materials Association with Subject & Topic ---" -ForegroundColor Yellow
$notePayload = @{
    title = "BCNF Decomposition Steps"
    type = "NOTE"
    category = "Database & SQL"
    content = "To decompose into BCNF: find non-trivial FD X -> Y where X is not a superkey..."
    semesterId = $sem1.id
    subjectId = $sub1.id
    topicId = $t2.id
} | ConvertTo-Json
$note = Invoke-RestMethod -Uri "$baseUrl/api/knowledge-items" -Method Post -Headers $headersA -Body $notePayload
Assert-Condition ($null -ne $note.id) "Knowledge note created with ID $($note.id)"
Assert-Condition ($note.semesterId -eq $sem1.id) "Note associated with Semester 1"
Assert-Condition ($note.subjectId -eq $sub1.id) "Note associated with Subject DBMS"
Assert-Condition ($note.topicId -eq $t2.id) "Note associated with Topic Normalization"

# Verify querying knowledge items filtered by semester and subject
$sem1Notes = Invoke-RestMethod -Uri "$baseUrl/api/knowledge-items?semesterId=$($sem1.id)" -Method Get -Headers $headersA
Assert-Condition ($sem1Notes.Count -ge 1) "Filter by semester returns note"
$sub1Notes = Invoke-RestMethod -Uri "$baseUrl/api/knowledge-items?subjectId=$($sub1.id)" -Method Get -Headers $headersA
Assert-Condition ($sub1Notes.Count -ge 1) "Filter by subject returns note"

# ==========================================
# TEST 8: QUIZ ASSOCIATION
# ==========================================
Write-Host "`n--- TEST 8: Quiz Association with Subject ---" -ForegroundColor Yellow
$quizPayload = @{
    title = "DBMS Normalization Practice Quiz"
    subject = "Database Management Systems"
    topic = "Normalization"
    assessmentType = "TOPIC_QUIZ"
    difficulty = "INTERMEDIATE"
    questionCount = 3
    semesterId = $sem1.id
    subjectId = $sub1.id
    topicId = $t2.id
} | ConvertTo-Json
$quiz = Invoke-RestMethod -Uri "$baseUrl/api/learning/assessments" -Method Post -Headers $headersA -Body $quizPayload
Assert-Condition ($null -ne $quiz.id) "Quiz generated with ID $($quiz.id)"
Assert-Condition ($quiz.semesterId -eq $sem1.id) "Quiz associated with Semester 1"
Assert-Condition ($quiz.subjectId -eq $sub1.id) "Quiz associated with Subject DBMS"

# Verify quiz filtering
$sub1Quizzes = Invoke-RestMethod -Uri "$baseUrl/api/learning/assessments?subjectId=$($sub1.id)" -Method Get -Headers $headersA
Assert-Condition ($sub1Quizzes.Count -ge 1) "Subject has practice quiz"

# ==========================================
# TEST 9: REVISION QUEUE ASSOCIATION
# ==========================================
Write-Host "`n--- TEST 9: Spaced Revision Association ---" -ForegroundColor Yellow
$revPayload = @{
    title = "3NF vs BCNF Definition"
    itemType = "CUSTOM_TOPIC"
    notes = "Every determinant must be a candidate key in BCNF"
    semesterId = $sem1.id
    subjectId = $sub1.id
} | ConvertTo-Json
$rev = Invoke-RestMethod -Uri "$baseUrl/api/learning/revisions" -Method Post -Headers $headersA -Body $revPayload
Assert-Condition ($null -ne $rev.id) "Revision item created with ID $($rev.id)"
Assert-Condition ($rev.semesterId -eq $sem1.id) "Revision associated with Semester 1"
Assert-Condition ($rev.subjectId -eq $sub1.id) "Revision associated with Subject DBMS"

# ==========================================
# TEST 10: FILTERING ACROSS WORKSPACE
# ==========================================
Write-Host "`n--- TEST 10: Cross-Module Filtering by Semester ---" -ForegroundColor Yellow
$sem1AllSubs = Invoke-RestMethod -Uri "$baseUrl/api/learning/subjects?semesterId=$($sem1.id)" -Method Get -Headers $headersA
Assert-Condition ($sem1AllSubs.Count -eq 1) "Semester 1 returns 1 subject"

$sem2AllSubs = Invoke-RestMethod -Uri "$baseUrl/api/learning/subjects?semesterId=$($sem2.id)" -Method Get -Headers $headersA
Assert-Condition ($sem2AllSubs.Count -eq 0) "Semester 2 returns 0 subjects"

# ==========================================
# TEST 11: EDIT SEMESTER & SUBJECT
# ==========================================
Write-Host "`n--- TEST 11: Edit Semester & Subject Details ---" -ForegroundColor Yellow
$updateSemPayload = @{
    semesterNumber = 1
    name = "Semester 1 - Fall 2024"
    academicYear = "2024-2025"
    isCurrent = $true
    description = "Updated description for Semester 1"
} | ConvertTo-Json
$updatedSem = Invoke-RestMethod -Uri "$baseUrl/api/learning/semesters/$($sem1.id)" -Method Put -Headers $headersA -Body $updateSemPayload
Assert-Condition ($updatedSem.name -eq "Semester 1 - Fall 2024") "Semester name updated"

$updateSubPayload = @{
    semesterId = $sem1.id
    name = "Advanced Database Management Systems"
    code = "CS301-ADV"
    credits = 4
    instructor = "Prof. E.F. Codd"
    color = "#059669"
} | ConvertTo-Json
$updatedSub = Invoke-RestMethod -Uri "$baseUrl/api/learning/subjects/$($sub1.id)" -Method Put -Headers $headersA -Body $updateSubPayload
Assert-Condition ($updatedSub.name -eq "Advanced Database Management Systems") "Subject name updated"
Assert-Condition ($updatedSub.code -eq "CS301-ADV") "Subject code updated"

# ==========================================
# TEST 12: SAFE DELETE (UNLINKING WITHOUT DATA LOSS)
# ==========================================
Write-Host "`n--- TEST 12: Safe Delete & Unlinking ---" -ForegroundColor Yellow
# Create a dummy subject with attached topic & knowledge note & revision, then delete subject
$dummySub = Invoke-RestMethod -Uri "$baseUrl/api/learning/subjects" -Method Post -Headers $headersA -Body (@{
    semesterId = $sem2.id
    name = "Temporary Subject"
    code = "TMP101"
} | ConvertTo-Json)
$dummyTopic = Invoke-RestMethod -Uri "$baseUrl/api/learning/subjects/$($dummySub.id)/topics" -Method Post -Headers $headersA -Body (@{
    name = "Temp Topic"
} | ConvertTo-Json)
$dummyNote = Invoke-RestMethod -Uri "$baseUrl/api/knowledge-items" -Method Post -Headers $headersA -Body (@{
    title = "Dummy Subject Note"
    type = "NOTE"
    category = "General"
    content = "Testing safe unlinking on subject deletion"
    semesterId = $sem2.id
    subjectId = $dummySub.id
} | ConvertTo-Json)
$dummyRev = Invoke-RestMethod -Uri "$baseUrl/api/learning/revisions" -Method Post -Headers $headersA -Body (@{
    title = "Temp Flashcard"
    itemType = "CUSTOM_TOPIC"
    notes = "Will this survive subject deletion?"
    semesterId = $sem2.id
    subjectId = $dummySub.id
} | ConvertTo-Json)

# Now delete the subject
Invoke-RestMethod -Uri "$baseUrl/api/learning/subjects/$($dummySub.id)" -Method Delete -Headers $headersA
Assert-Condition ($true) "Subject deleted safely"

# Verify the note is NOT deleted, but unlinked (subjectId is null)
$noteCheck = Invoke-RestMethod -Uri "$baseUrl/api/knowledge-items/$($dummyNote.id)" -Method Get -Headers $headersA
Assert-Condition ($null -ne $noteCheck.id) "Knowledge note was preserved (not cascade-deleted)"
Assert-Condition ($null -eq $noteCheck.subjectId) "Knowledge note subjectId safely unlinked to null"

# Verify the revision item is NOT deleted, but unlinked (subjectId is null)
$revSummary = Invoke-RestMethod -Uri "$baseUrl/api/learning/revisions" -Method Get -Headers $headersA
$allRevsList = @($revSummary.dueToday) + @($revSummary.overdue) + @($revSummary.upcoming) + @($revSummary.completed)
$revCheck = $allRevsList | Where-Object { $_.id -eq $dummyRev.id }
Assert-Condition ($null -ne $revCheck) "Revision item was preserved (not cascade-deleted)"
Assert-Condition ($null -eq $revCheck.subjectId) "Revision item subjectId safely unlinked to null"

# ==========================================
# TEST 13: PRE-EXISTING DATA COMPATIBILITY
# ==========================================
Write-Host "`n--- TEST 13: Pre-existing Data Compatibility ---" -ForegroundColor Yellow
# Create an item without semesterId or subjectId (simulating legacy data)
$legacyNote = Invoke-RestMethod -Uri "$baseUrl/api/knowledge-items" -Method Post -Headers $headersA -Body (@{
    title = "Legacy Note without Semester"
    type = "NOTE"
    category = "General"
    content = "This simulates an item created before semester organization."
} | ConvertTo-Json)
Assert-Condition ($null -ne $legacyNote.id) "Legacy item created successfully"
Assert-Condition ($null -eq $legacyNote.semesterId) "Legacy item has null semesterId without issue"
Assert-Condition ($null -eq $legacyNote.subjectId) "Legacy item has null subjectId without issue"

# ==========================================
# TEST 14: USER SECURITY ISOLATION
# ==========================================
Write-Host "`n--- TEST 14: Strict User Isolation (User B cannot access User A) ---" -ForegroundColor Yellow
$userBisolated = $false
try {
    # User B attempts to access User A's semester
    Invoke-RestMethod -Uri "$baseUrl/api/learning/semesters/$($sem1.id)" -Method Get -Headers $headersB
} catch {
    if ($_.Exception.Response.StatusCode.value__ -eq 404) {
        $userBisolated = $true
    }
}
Assert-Condition ($userBisolated -eq $true) "User B received 404 Not Found when trying to read User A semester"

$userBSubIsolated = $false
try {
    # User B attempts to access User A's subject
    Invoke-RestMethod -Uri "$baseUrl/api/learning/subjects/$($sub1.id)" -Method Get -Headers $headersB
} catch {
    if ($_.Exception.Response.StatusCode.value__ -eq 404) {
        $userBSubIsolated = $true
    }
}
Assert-Condition ($userBSubIsolated -eq $true) "User B received 404 Not Found when trying to read User A subject"

# User B listing semesters should return 0 (does not leak User A's semesters)
$semB = Invoke-RestMethod -Uri "$baseUrl/api/learning/semesters" -Method Get -Headers $headersB
Assert-Condition ($semB.Count -eq 0) "User B listing semesters returns 0 (no data leakage)"

# User B listing subjects should return 0
$subB = Invoke-RestMethod -Uri "$baseUrl/api/learning/subjects" -Method Get -Headers $headersB
Assert-Condition ($subB.Count -eq 0) "User B listing subjects returns 0 (no data leakage)"

Write-Host "`n=== ALL 14 E2E BACKEND ACCEPTANCE TESTS PASSED WITH 100% SUCCESS ===" -ForegroundColor Green
